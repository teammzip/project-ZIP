package com.zip.backend.documents;

import com.zip.backend.ai.AiService;
import com.zip.backend.ai.GeminiClient;
import com.zip.backend.bills.BillDocumentIdentity;
import com.zip.backend.bills.BillInput;
import com.zip.backend.bills.BillRepository;
import com.zip.backend.bills.BillService;
import com.zip.backend.common.ApiException;
import com.zip.backend.memo.MemoService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Service
public class DocumentImportService {
    private static final Map<String, String> BILL_NAMES = Map.of(
        "ELECTRICITY", "전기요금", "GAS", "가스요금", "WATER", "수도요금", "MANAGEMENT", "관리비");

    public record BillPreview(String draftId, String kind, Long amount, String dueDate, String issuer, String billingMonth) {}
    public record ReportPreview(String draftId, String text) {}
    public record BillConfirmation(String month, String kind, String name, JsonNode amount, String dueDate) {}
    public record ReportConfirmation(String title, String body) {}

    private final GeminiClient gemini;
    private final OcrSpaceClient ocr;
    private final AiService ai;
    private final BillService bills;
    private final BillRepository billRepository;
    private final MemoService memos;
    private final DocumentImportDrafts drafts;
    private final Clock clock;
    private final JsonMapper json;

    public DocumentImportService(GeminiClient gemini, OcrSpaceClient ocr, AiService ai, BillService bills,
                                 BillRepository billRepository, MemoService memos, DocumentImportDrafts drafts,
                                 Clock clock, JsonMapper json) {
        this.gemini = gemini;
        this.ocr = ocr;
        this.ai = ai;
        this.bills = bills;
        this.billRepository = billRepository;
        this.memos = memos;
        this.drafts = drafts;
        this.clock = clock;
        this.json = json;
    }

    public BillPreview readBill(long user, long session, String month, String timeZone, DocumentPhoto photo) {
        bills.writableMonth(month, timeZone);
        String photoHash = photo.sha256();
        if (billRepository.photoImport(user, photoHash) != null) {
            throw new ApiException(409, "이미 등록한 사진이에요. 등록된 내역을 확인해 주세요.");
        }
        if (!gemini.enabled()) throw new ApiException(503, "고지서 인식 설정이 필요해요. 직접 등록을 이용해 주세요.", "AI_DISABLED");
        var root = useAnalysis(user, () -> readBillJson(photo));
        String kind = root.path("kind").asText("");
        if ("UNSUPPORTED".equals(kind)) throw new ApiException(422, "전기·가스·수도·관리비 고지서 한 장을 올려 주세요.");
        if (!BILL_NAMES.containsKey(kind)) kind = "";
        String documentHash = kind.isEmpty() ? null : BillDocumentIdentity.from(root);
        if (documentHash != null && billRepository.documentExists(user, documentHash)) {
            throw new ApiException(409, "이미 등록된 고지서예요. 등록된 내역을 확인해 주세요.");
        }
        var rawAmount = root.path("amount");
        Long amount = rawAmount.isIntegralNumber() && rawAmount.canConvertToLong()
            ? validField(() -> BillInput.amount(rawAmount.longValue())) : null;
        String dueDate = validField(() -> BillInput.dueDate(root.path("dueDate").asText()).toString());
        String issuer = validField(() -> BillInput.text(root.path("issuer").asText(), "발행처", 200));
        String billingMonth = validField(() -> BillInput.month(root.path("billingMonth").asText()).toString());
        String id = drafts.create(user, session, DocumentImportDrafts.Kind.BILL, timeZone, photoHash, documentHash);
        return new BillPreview(id, kind, amount, dueDate, issuer, billingMonth);
    }

    private JsonNode readBillJson(DocumentPhoto photo) {
        try {
            var root = json.readTree(gemini.utilityBill(photo.bytes(), photo.mime()));
            if (root == null || !root.isObject() || !root.path("kind").isString()) {
                throw new IllegalStateException("Missing utility bill classification");
            }
            return root;
        } catch (RuntimeException error) {
            throw new ApiException(502, "고지서 인식에 실패했어요. 잠시 후 다시 시도해 주세요.", "AI_FAILED");
        }
    }

    public ReportPreview readReport(long user, long session, DocumentPhoto photo) {
        if (!ocr.enabled()) throw new ApiException(503, "수기 신고서 OCR이 아직 연결되지 않았어요.", "OCR_DISABLED");
        String text = useAnalysis(user, () -> {
            String recognized = ocr.read(photo);
            if (recognized.isBlank()) throw new ApiException(422, "읽을 수 있는 글자가 없어요. 초점이 맞고 그림자가 없는 사진으로 다시 시도해 주세요.");
            return recognized;
        });
        String id = drafts.create(user, session, DocumentImportDrafts.Kind.REPORT, null, null, null);
        return new ReportPreview(id, text);
    }

    private <T> T useAnalysis(long user, Supplier<T> action) {
        var date = LocalDate.now(clock.withZone(ZoneId.of("Asia/Seoul")));
        if (!ai.takeQuestion(user, date)) throw new ApiException(429, "오늘 AI 사용량을 모두 사용했어요.", "AI_LIMIT");
        try { return action.get(); }
        catch (RuntimeException error) { ai.giveBack(user, date); throw error; }
    }

    private static <T> T validField(Supplier<T> field) {
        try { return field.get(); }
        catch (ApiException error) { return null; }
    }

    @Transactional
    public DocumentImportDrafts.Saved registerBill(long user, long session, UUID id, BillConfirmation input) {
        var draft = drafts.lock(user, session, id, DocumentImportDrafts.Kind.BILL);
        if (draft.saved() != null) return draft.saved();
        if (input.kind() == null || !BILL_NAMES.containsKey(input.kind())) {
            throw new ApiException(400, "전기·가스·수도·관리비 중 고지서 종류를 선택해 주세요.");
        }
        if ("MANAGEMENT".equals(input.kind())) {
            var month = bills.writableMonth(input.month(), draft.timeZone());
            var home = billRepository.housing(user);
            if (home != null && home.managementId() != null) {
                var payment = billRepository.payment(home.managementId(), month);
                if (payment != null && payment.deletedAt() == null) {
                    throw new ApiException(409, "등록 월에 계약 관리비가 이미 있어요. 고정 지출과 내 집 정보에서 확인해 주세요.");
                }
            }
        }
        Map<String, Object> bill = new LinkedHashMap<>();
        bill.put("name", input.name());
        bill.put("tag", input.kind().equals("MANAGEMENT") ? BILL_NAMES.get(input.kind()) : "공과금");
        bill.put("amount", input.amount() != null && input.amount().isIntegralNumber() ? input.amount().numberValue() : null);
        bill.put("dueDate", input.dueDate());
        var registered = bills.registerPhoto(user, session, input.month(), draft.timeZone(), draft.photoHash(), draft.documentHash(), bill);
        var saved = new DocumentImportDrafts.Saved(registered.id(), registered.month());
        drafts.complete(id, saved);
        return saved;
    }

    @Transactional
    public DocumentImportDrafts.Saved saveReport(long user, long session, UUID id, ReportConfirmation input) {
        var draft = drafts.lock(user, session, id, DocumentImportDrafts.Kind.REPORT);
        if (draft.saved() != null) {
            if (draft.saved().month() != null) throw new ApiException(409, "이미 고지서에 저장한 인식 결과예요.");
            return draft.saved();
        }
        var memo = memos.create(user, reportInput(input.title(), input.body()));
        var saved = new DocumentImportDrafts.Saved(memo.id(), null);
        drafts.complete(id, saved);
        return saved;
    }

    static MemoService.MemoInput reportInput(String title, String body) {
        if (title == null || title.isBlank() || body == null || body.isBlank()) {
            throw new ApiException(400, "신고서 제목과 내용을 입력해 주세요.");
        }
        return new MemoService.MemoInput(title.strip(), body, null, null, null, null);
    }
}
