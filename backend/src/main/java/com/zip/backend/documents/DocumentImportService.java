package com.zip.backend.documents;

import com.zip.backend.ai.AiService;
import com.zip.backend.ai.GeminiClient;
import com.zip.backend.bills.BillDocumentIdentity;
import com.zip.backend.bills.BillInput;
import com.zip.backend.bills.BillRepository;
import com.zip.backend.bills.BillService;
import com.zip.backend.common.ApiException;
import com.zip.backend.ledger.LedgerService;
import com.zip.backend.memo.MemoService;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;
import javax.net.ssl.SSLException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.http.converter.HttpMessageConversionException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Service
public class DocumentImportService {
    private static final Logger log = LoggerFactory.getLogger(DocumentImportService.class);
    private static final Map<String, String> BILL_NAMES = Map.of(
        "ELECTRICITY", "전기요금", "GAS", "가스요금", "WATER", "수도요금", "MANAGEMENT", "관리비");
    private static final Set<String> INCOME_KINDS = Set.of("SALARY", "INTEREST", "PENSION", "RENT", "OTHER", "UNKNOWN");

    public record BillPreview(String draftId, String kind, Long amount, String dueDate, String issuer, String billingMonth) {}
    public record ReportPreview(String draftId, String text) {}
    public sealed interface IncomeReadResult permits IncomePreview, RegisteredIncomeDocument {}
    public record IncomePreview(String draftId, String kind, Long amount, String receivedDate) implements IncomeReadResult {}
    public record RegisteredIncomeDocument(String id, String registeredMonth) implements IncomeReadResult {}
    public record BillConfirmation(String month, String kind, String name, JsonNode amount, String dueDate) {}
    public record IncomeConfirmation(String cat, JsonNode amount, String receivedDate) {}
    /** 가계부와 설문이 함께 쓰는 확정 저장 값. 중복 확인이 먼저라 여기서는 검증하지 않아요 */
    private record IncomeSave(String cat, Object amount, String receivedDate) {}
    public record ReportConfirmation(String title, String body) {}

    private final GeminiClient gemini;
    private final AzureOcrClient ocr;
    private final AiService ai;
    private final BillService bills;
    private final BillRepository billRepository;
    private final MemoService memos;
    private final LedgerService ledger;
    private final DocumentImportDrafts drafts;
    private final Clock clock;
    private final JsonMapper json;

    public DocumentImportService(GeminiClient gemini, AzureOcrClient ocr, AiService ai, BillService bills,
                                 BillRepository billRepository, MemoService memos, LedgerService ledger, DocumentImportDrafts drafts,
                                 Clock clock, JsonMapper json) {
        this.gemini = gemini;
        this.ocr = ocr;
        this.ai = ai;
        this.bills = bills;
        this.billRepository = billRepository;
        this.memos = memos;
        this.ledger = ledger;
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
        return useAnalysis(user, () -> createBillPreview(user, session, timeZone, photoHash, readBillJson(photo)));
    }

    private BillPreview createBillPreview(long user, long session, String timeZone, String photoHash, JsonNode root) {
        String kind = root.path("kind").asString("");
        if ("UNSUPPORTED".equals(kind)) throw new ApiException(422, "전기·가스·수도·관리비 고지서 한 장을 올려 주세요.");
        if (!BILL_NAMES.containsKey(kind)) kind = "";
        String documentHash = kind.isEmpty() ? null : BillDocumentIdentity.from(root);
        if (documentHash != null && billRepository.documentExists(user, documentHash)) {
            throw new ApiException(409, "이미 등록된 고지서예요. 등록된 내역을 확인해 주세요.");
        }
        var rawAmount = root.path("amount");
        Long amount = rawAmount.isIntegralNumber() && rawAmount.canConvertToLong()
            ? validField(() -> BillInput.amount(rawAmount.longValue())) : null;
        String dueDate = validField(() -> BillInput.dueDate(root.path("dueDate").asString("")).toString());
        String issuer = validField(() -> BillInput.text(root.path("issuer").asString(""), "발행처", 200));
        String billingMonth = validField(() -> BillInput.month(root.path("billingMonth").asString("")).toString());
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
        return useAnalysis(user, () -> {
            String recognized = ocr.read(photo);
            if (recognized.isBlank()) throw new ApiException(422, "읽을 수 있는 글자가 없어요. 사진의 방향과 초점을 확인한 뒤 다시 시도해 주세요.");
            String id = drafts.create(user, session, DocumentImportDrafts.Kind.REPORT, null, null, null);
            return new ReportPreview(id, recognized);
        });
    }

    public IncomeReadResult readIncome(long user, long session, String timeZone, DocumentPhoto file) {
        LocalDate today;
        try { today = LocalDate.now(clock.withZone(ZoneId.of(timeZone))); }
        catch (DateTimeException error) { throw new ApiException(400, "시간대를 확인해 주세요."); }
        String hash = file.sha256();
        var registered = drafts.registeredIncome(user, hash);
        if (registered != null) return new RegisteredIncomeDocument(registered.id(), registered.month());
        if (!gemini.enabled()) throw new ApiException(503, "수입 문서 인식이 아직 연결되지 않았어요. 직접 기록을 이용해 주세요.", "AI_DISABLED");
        return useAnalysis(user, () -> {
            var root = readIncomeJson(file);
            String kind = root.path("kind").asString("");
            if ("UNSUPPORTED".equals(kind)) throw new ApiException(422, "실제로 지급된 원화 수입 한 건이 담긴 문서를 올려 주세요.");
            if (!INCOME_KINDS.contains(kind)) throw incomeRecognitionFailed("invalid_kind");
            var rawAmount = root.path("amount");
            Long amount = rawAmount.isIntegralNumber() && rawAmount.canConvertToLong()
                && rawAmount.longValue() > 0 && rawAmount.longValue() <= 999999999 ? rawAmount.longValue() : null;
            LocalDate date = validField(() -> BillInput.dueDate(root.path("receivedDate").asString("")));
            String draftId = drafts.create(user, session, DocumentImportDrafts.Kind.INCOME, timeZone, hash, null);
            return new IncomePreview(draftId, kind, amount, date != null && !date.isAfter(today) ? date.toString() : null);
        });
    }

    public LedgerService.IncomeDocumentReceipt incomeReceipt(long user, long id) {
        return ledger.incomeDocumentReceipt(user, id);
    }

    private JsonNode readIncomeJson(DocumentPhoto file) {
        String response;
        try {
            response = requestIncome(file);
        } catch (RuntimeException error) {
            if (error instanceof RestClientResponseException upstream) {
                // Never log the upstream body, exception message, file, or member identifiers.
                log.warn("Income document recognition failed: reason=upstream_http status={}", upstream.getStatusCode().value());
                if (upstream.getStatusCode().value() == 429) {
                    throw new ApiException(503, "AI 사용 한도에 도달했어요. 잠시 뒤 다시 시도하거나 직접 기록해 주세요.", "AI_QUOTA");
                }
                if (upstream.getStatusCode().value() == 503) {
                    throw new ApiException(503, "AI 수입 문서 인식 서비스를 지금 이용할 수 없어요. 잠시 후 다시 시도하거나 수입을 직접 기록해 주세요.", "AI_UNAVAILABLE");
                }
                throw incomeRecognitionError();
            }
            logIncomeRequestFailure(error);
            throw incomeRecognitionError();
        }
        if (response == null || response.isBlank()) throw incomeRecognitionFailed("empty_response");
        JsonNode root;
        try {
            root = json.readTree(response);
        } catch (RuntimeException error) {
            throw incomeRecognitionFailed("invalid_json");
        }
        if (root != null && root.isObject() && root.path("kind").isString()) return root;
        throw incomeRecognitionFailed("invalid_response");
    }

    private String requestIncome(DocumentPhoto file) {
        long started = System.nanoTime();
        try {
            return gemini.fixedIncomeDocument(file.bytes(), file.mime());
        } catch (RestClientResponseException error) {
            // A second 30s read must still fit the browser's 45s request timeout.
            if (error.getStatusCode().value() != 503 || System.nanoTime() - started >= 5_000_000_000L) throw error;
            log.warn("Income document recognition retry: reason=upstream_http status=503 attempt=2");
            try {
                Thread.sleep(ThreadLocalRandom.current().nextLong(1000, 1251));
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw error;
            }
            return gemini.fixedIncomeDocument(file.bytes(), file.mime());
        }
    }

    private static ApiException incomeRecognitionFailed(String reason) {
        log.warn("Income document recognition failed: reason={}", reason);
        return incomeRecognitionError();
    }

    private static void logIncomeRequestFailure(RuntimeException error) {
        String failure = "unexpected";
        StringBuilder types = new StringBuilder();
        var visited = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
        for (Throwable cause = error; cause != null && visited.size() < 8 && visited.add(cause); cause = cause.getCause()) {
            if (!types.isEmpty()) types.append("->");
            types.append(cause.getClass().getSimpleName());
            if (failure.equals("unexpected")) {
                if (cause instanceof SocketTimeoutException) failure = "timeout";
                else if (cause instanceof UnknownHostException) failure = "dns";
                else if (cause instanceof SSLException) failure = "tls";
                else if (cause instanceof ConnectException) failure = "connection";
                else if (cause instanceof HttpMessageConversionException) failure = "response_conversion";
            }
        }
        // Log class names only: cause messages may include keys, URLs, or document data.
        log.warn("Income document recognition failed: reason=upstream_request failure={} types={}", failure, types);
    }

    private static ApiException incomeRecognitionError() {
        return new ApiException(502, "수입 문서를 읽지 못했어요. 잠시 후 다시 시도해 주세요.", "AI_FAILED");
    }

    private static ApiException duplicateIncomeFile() {
        return new ApiException(409, "이미 등록한 파일이에요. 고정 수입 내역을 확인해 주세요.");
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
    public DocumentImportDrafts.Saved registerIncome(long user, long session, UUID id, IncomeConfirmation input) {
        var amount = input.amount();
        var income = new IncomeSave(input.cat(),
            amount != null && amount.isIntegralNumber() ? amount.numberValue() : null, input.receivedDate());
        return registerIncome(user, session, id, income, true);
    }

    @Transactional
    public void registerOnboardingSalary(long user, long session, UUID id, Object amount, String receivedDate) {
        registerIncome(user, session, id, new IncomeSave("월급", amount, receivedDate), false);
    }

    private DocumentImportDrafts.Saved registerIncome(long user, long session, UUID id, IncomeSave income, boolean replay) {
        var draft = drafts.lock(user, session, id, DocumentImportDrafts.Kind.INCOME);
        String existingId = drafts.registeredIncomeId(user, draft.photoHash());
        if (draft.saved() != null) {
            if (!replay && existingId != null) throw duplicateIncomeFile();
            if (draft.saved().id().equals(existingId)) return draft.saved();
            throw new ApiException(410, "이 인식 결과로 등록한 수입이 삭제됐어요. 파일을 다시 읽어 주세요.");
        }
        if (existingId != null) throw duplicateIncomeFile();
        long incomeId = ledger.importFixedIncome(user, session, draft.timeZone(), income.amount(), income.receivedDate(), income.cat());
        drafts.recordIncomeFile(user, draft.photoHash(), incomeId);
        var saved = new DocumentImportDrafts.Saved(Long.toString(incomeId), YearMonth.from(LocalDate.parse(income.receivedDate())).toString());
        drafts.complete(id, saved);
        return saved;
    }

    @Transactional
    public DocumentImportDrafts.Saved registerBill(long user, long session, UUID id, BillConfirmation input) {
        var draft = drafts.lock(user, session, id, DocumentImportDrafts.Kind.BILL);
        if (draft.saved() != null) return draft.saved();
        if (input.kind() == null || !BILL_NAMES.containsKey(input.kind())) {
            throw new ApiException(400, "전기·가스·수도·관리비 중 고지서 종류를 선택해 주세요.");
        }
        String tag = input.kind().equals("MANAGEMENT") ? BILL_NAMES.get(input.kind()) : "공과금";
        var amount = input.amount();
        var bill = new BillInput.PhotoRegistration(input.name(), tag,
            amount != null && amount.isIntegralNumber() ? amount.numberValue() : null, input.dueDate());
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
