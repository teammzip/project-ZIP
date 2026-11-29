package com.zip.backend.documents;

import com.zip.backend.bills.BillInput;
import com.zip.backend.bills.BillRepository;
import com.zip.backend.common.ApiException;
import com.zip.backend.memo.MemoService;
import java.time.YearMonth;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
public class BillReportService {
    public record ReportMemo(String memoId, String title, String body, boolean checklist, String revision) {}
    public record ReportWrite(String title, String body, String revision, UUID draftId) {}

    private final BillRepository bills;
    private final MemoService memos;
    private final DocumentImportDrafts drafts;
    private final JsonMapper json;

    BillReportService(BillRepository bills, MemoService memos, DocumentImportDrafts drafts, JsonMapper json) {
        this.bills = bills;
        this.memos = memos;
        this.drafts = drafts;
        this.json = json;
    }

    @Transactional(readOnly = true)
    public ReportMemo read(long user, long billId, String monthValue) {
        var month = BillInput.month(monthValue);
        return snapshot(user, billId, month, recordedPayment(user, billId, month));
    }

    @Transactional
    public ReportMemo save(long user, long session, long billId, String monthValue, ReportWrite input) {
        var month = BillInput.month(monthValue);
        var draftId = input.draftId();
        DocumentImportDrafts.Saved completed = null;
        if (draftId == null) drafts.lockUser(user, session);
        else completed = drafts.lock(user, session, draftId, DocumentImportDrafts.Kind.REPORT).saved();

        var before = snapshot(user, billId, month, recordedPayment(user, billId, month));
        if (completed != null) {
            if (completed.id().equals(before.memoId()) && monthValue.equals(completed.month())) return before;
            throw new ApiException(409, "이미 다른 메모에 저장한 인식 결과예요.");
        }
        if (before.checklist()) throw new ApiException(409, "체크리스트 메모는 메모 화면에서 수정해 주세요.");
        if (before.memoId() == null && draftId == null) throw new ApiException(400, "신고서 사진을 먼저 읽어 주세요.");
        var fields = DocumentImportService.reportInput(input.title(), input.body());
        if (!before.revision().equals(input.revision())) {
            if (draftId == null && before.title().equals(fields.title()) && before.body().equals(fields.body())) return before;
            throw new ApiException(409, "메모가 바뀌었어요. 최신 내용을 다시 열어 확인해 주세요.", "REPORT_MEMO_CHANGED");
        }

        var saved = before.memoId() == null
            ? memos.createBillMemo(user, billId, month, bills.find(user, billId).name(), fields)
            : memos.update(user, before.memoId(), fields);
        bills.attachMemo(user, billId, month, saved.id());
        if (draftId != null) drafts.complete(draftId, new DocumentImportDrafts.Saved(saved.id(), monthValue));
        return result(billId, month, saved.id(), saved.title(), saved.body(), saved.checklist());
    }

    private BillRepository.Payment recordedPayment(long user, long billId, YearMonth month) {
        bills.find(user, billId);
        var payment = bills.payment(billId, month);
        if (payment == null || payment.deletedAt() != null) {
            throw new ApiException(404, "선택한 월에 등록된 고지서를 찾을 수 없어요.");
        }
        return payment;
    }

    private ReportMemo snapshot(long user, long billId, YearMonth month, BillRepository.Payment payment) {
        var reference = bills.memoReference(billId, month);
        if (reference == null) {
            return result(billId, month, null, "수기 신고서", Objects.toString(payment.memo(), ""), false);
        }
        var memo = memos.read(user, reference.id());
        return result(billId, month, memo.id(), memo.title(), memo.body(), memo.checklist());
    }

    private ReportMemo result(long billId, YearMonth month, String memoId, String title, String body, boolean checklist) {
        // The revision checks the exact starting text, including edits within the same second.
        var revision = UUID.nameUUIDFromBytes(json.writeValueAsBytes(new Object[]{billId, month.toString(), memoId, title, body, checklist}));
        return new ReportMemo(memoId, title, body, checklist, revision.toString());
    }
}
