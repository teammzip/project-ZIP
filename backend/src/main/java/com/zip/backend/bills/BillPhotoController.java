package com.zip.backend.bills;

import com.zip.backend.ai.AiCardData;
import com.zip.backend.ai.AiService;
import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import com.zip.backend.documents.DocumentPhoto;
import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.json.JsonMapper;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/ai/conversations/{conversationId}/bill-photo")
public class BillPhotoController {
    /** 잠근 초안 한 줄에서 결정에 쓰는 칸들 */
    private record LockedDraft(String state, String periodYm, String timeZone, String photoHash, String documentHash,
        String inputJson, java.sql.Timestamp expiresAt) {}

    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final com.zip.backend.ai.AiRepository conversations;
    private final GeminiClient gemini;
    private final BillService bills;
    private final BillRepository repository;
    private final AiService ai;
    private final AuthRepository auth;
    private final JsonMapper json;
    private final Clock clock;
    private final org.springframework.transaction.support.TransactionTemplate tx;
    public BillPhotoController(GeminiClient gemini, BillService bills, BillRepository repository, AiService ai, AuthRepository auth, JsonMapper json, Clock clock, org.springframework.transaction.support.TransactionTemplate tx, org.springframework.jdbc.core.JdbcTemplate jdbc, com.zip.backend.ai.AiRepository conversations) {
        this.gemini=gemini; this.bills=bills; this.repository=repository; this.ai=ai; this.auth=auth; this.json=json; this.clock=clock;
        this.tx=tx; this.jdbc=jdbc; this.conversations=conversations;
    }

    @PostMapping(consumes="multipart/form-data")
    public BillPhotoResponse register(@AuthenticationPrincipal Jwt jwt, @PathVariable long conversationId,
        @RequestParam("month") String month, @RequestParam("timeZone") String timeZone,
        @RequestParam(name="question", defaultValue=BillPhotoRequest.DEFAULT_QUESTION) String question,
        @RequestParam("photo") MultipartFile photo) throws IOException {
        // RequestParam keeps accepting text fields from both the query and the multipart form.
        var request = new BillPhotoRequest(month, timeZone, question, photo);
        long user=Jwts.userId(jwt), session=Jwts.sessionId(jwt);
        if (!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"로그인이 만료됐어요.");
        requireBillConversation(user,conversationId);
        ai.requireConversation(user,conversationId);
        request.validate(clock);
        var image=DocumentPhoto.read(request.photo());
        byte[] bytes=image.bytes();
        String mime=image.mime();
        String hash=image.sha256();
        if (repository.photoImport(user,hash)!=null) throw new ApiException(409,"이미 등록한 사진이에요. 등록된 내역을 확인해 주세요.");
        if (!gemini.enabled()) throw new ApiException(503,"AI 사진 인식 설정이 필요해요. 직접 등록을 이용해 주세요.","AI_DISABLED");
        var date=LocalDate.now(clock.withZone(ZoneId.of("Asia/Seoul")));
        if (!ai.takeQuestion(user,date)) throw new ApiException(429,"오늘 AI 사용량을 모두 사용했어요.","AI_LIMIT");
        try {
            BillPhotoResponse.Preview preview;
            BillInput.PhotoRegistration input;
            String documentHash;
            try {
                var qr=BillQrReader.reference(bytes);
                var root=json.readTree(qr.isBlank()
                    ? gemini.billImage(bytes,mime,request.month(),request.timeZone())
                    : gemini.billImage(bytes,mime,request.month(),request.timeZone(),qr));
                documentHash=BillDocumentIdentity.from(root);
                if (!root.path("readable").asBoolean(false)) throw new ApiException(422,"금액·납부 기한을 명확히 읽지 못했어요. 선명한 고지서를 올리거나 직접 등록해 주세요.");
                var amount=root.path("amount");
                if (!amount.isIntegralNumber() || !amount.canConvertToLong()) throw BillInput.bad("금액을 읽지 못했어요.");
                preview=new BillPhotoResponse.Preview(root.path("name").asString(), root.path("tag").asString(),
                    amount.longValue(), root.path("dueDate").asString());
                input = new BillInput.PhotoRegistration(preview.name(), preview.tag(), preview.amount(), preview.dueDate());
                input.validated();
            } catch (ApiException error) { throw error; }
            catch (RuntimeException error) { throw new ApiException(502,"AI 사진 인식에 실패했어요. 잠시 후 다시 시도하거나 직접 등록해 주세요."); }
            return tx.execute(status -> {
                auth.lockUser(user);
                if (!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"로그인이 만료됐어요.");
                requireBillConversation(user,conversationId);
                String draftId=UUID.randomUUID().toString();
                jdbc.update("INSERT INTO bill_photo_drafts(id,user_id,conversation_id,period_ym,time_zone,photo_hash,document_hash,input_json,expires_at) VALUES (?,?,?,?,?,?,?,?,?)",
                    draftId,user,conversationId,request.month(),request.timeZone(),hash,documentHash,json.writeValueAsString(BillPhotoDraftInput.pending(preview.name(),preview.tag(),preview.amount(),preview.dueDate())),java.sql.Timestamp.from(clock.instant().plusSeconds(1800)));
                String answer="고지서에서 읽은 "+preview.name()+" "+preview.amount()+"원, 납부 기한 "+preview.dueDate()+"을 "+request.month()+" 가계부에 등록할까요? 아직 등록하지 않았어요.";
                if (documentHash==null) answer+=" 고지서 식별 정보가 불명확해 다른 사진과의 중복 여부는 확인하지 못했어요.";
                var exchange=ai.record(user,conversationId,request.question(),answer,null);
                return new BillPhotoResponse(draftId,preview,exchange.reply());
            });
        } catch (RuntimeException error) { ai.giveBack(user,date); throw error; }
    }

    private void requireBillConversation(long user,long conversation) {
        if (!"bill".equals(conversations.find(conversation,user).orElseThrow(() -> new ApiException(404,"대화를 찾을 수 없어요.")).topic()))
            throw new ApiException(403,"공과금·생활비 카드에서만 고지서를 등록할 수 있어요.");
    }

    @PostMapping("/{draftId}/decision")
    public BillPhotoResponse.Decision decide(@AuthenticationPrincipal Jwt jwt, @PathVariable long conversationId,
        @PathVariable String draftId, @RequestBody BillPhotoDecisionRequest decision) {
        boolean register = decision.validatedRegister();
        long user=Jwts.userId(jwt),session=Jwts.sessionId(jwt);
        return tx.execute(status -> {
            auth.lockUser(user);
            if (!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"로그인이 만료됐어요.");
            requireBillConversation(user,conversationId);
            // 한 번의 잠금 조회로 칸과 만료 시각을 함께 읽음. 만료 시각은 getTimestamp 로 읽어야 MySQL DATETIME 에서도 맞음
            var drafts=jdbc.query("SELECT state,period_ym,time_zone,photo_hash,document_hash,input_json,expires_at FROM bill_photo_drafts WHERE id=? AND user_id=? AND conversation_id=? FOR UPDATE",
                (rs,row)->new LockedDraft(rs.getString("state"), rs.getString("period_ym"), rs.getString("time_zone"),
                    rs.getString("photo_hash"), rs.getString("document_hash"), rs.getString("input_json"), rs.getTimestamp("expires_at")),
                draftId,user,conversationId);
            if(drafts.isEmpty()) throw new ApiException(404,"인식 결과를 찾을 수 없어요.");
            var draft=drafts.get(0);
            String decidedState = register ? "REGISTERED" : "CANCELLED";
            var stored = json.readValue(draft.inputJson(), BillPhotoDraftInput.class);
            if (!"PENDING".equals(draft.state())) {
                long replyId = stored.decisionReplyId() == null ? 0 : stored.decisionReplyId();
                if (decidedState.equals(draft.state()) && replyId > 0) {
                    return new BillPhotoResponse.Decision(register, ai.reply(user, conversationId, replyId));
                }
                throw new ApiException(409, "이미 처리한 인식 결과예요.");
            }
            if(draft.expiresAt()==null || !draft.expiresAt().toInstant().isAfter(clock.instant())) throw new ApiException(410,"인식 결과가 만료됐어요. 사진을 다시 올려 주세요.");
            BillResponse bill = null;
            if(register) {
                bill=bills.registerPhoto(user,session,draft.periodYm(),draft.timeZone(),draft.photoHash(),draft.documentHash(),stored.registration());
            }
            String answer=bill!=null?bill.month()+" 고지서를 가계부에 등록했어요.":"가계부에 등록하지 않았어요.";
            var exchange=ai.record(user,conversationId,register?"가계부에 등록해 주세요.":"등록하지 않을게요.",answer,
                bill==null?null:new AiCardData.RegisteredBillLink(bill));
            long replyId = Long.parseLong(exchange.reply().id());
            jdbc.update("UPDATE bill_photo_drafts SET state=?, input_json=? WHERE id=?", decidedState, json.writeValueAsString(stored.decided(replyId)), draftId);
            return new BillPhotoResponse.Decision(register, exchange.reply());
        });
    }

}
