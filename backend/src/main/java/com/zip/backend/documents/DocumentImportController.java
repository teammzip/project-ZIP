package com.zip.backend.documents;

import com.zip.backend.bills.BillInput;
import com.zip.backend.common.ApiException;
import com.zip.backend.ledger.LedgerService;
import java.io.IOException;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/documents")
public class DocumentImportController {
    private final DocumentImportService imports;
    private final BillReportService reports;

    public DocumentImportController(DocumentImportService imports, BillReportService reports) {
        this.imports = imports;
        this.reports = reports;
    }

    @PostMapping(path = "/bills/preview", consumes = "multipart/form-data")
    public DocumentImportService.BillPreview bill(@AuthenticationPrincipal Jwt jwt, @RequestParam String month,
                                                  @RequestParam String timeZone, @RequestParam MultipartFile photo) throws IOException {
        return imports.readBill(user(jwt), session(jwt), month, timeZone, DocumentPhoto.read(photo));
    }

    @PostMapping("/bills/{id}/register")
    public DocumentImportDrafts.Saved register(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                               @RequestBody DocumentImportService.BillConfirmation input) {
        return imports.registerBill(user(jwt), session(jwt), id, input);
    }

    @PostMapping(path = "/incomes/preview", consumes = "multipart/form-data")
    public DocumentImportService.IncomeReadResult income(@AuthenticationPrincipal Jwt jwt, @RequestParam String timeZone,
                                                          @RequestParam MultipartFile file) throws IOException {
        return imports.readIncome(user(jwt), session(jwt), timeZone, DocumentPhoto.readIncome(file));
    }

    @PostMapping("/incomes/{id}/register")
    public DocumentImportDrafts.Saved registerIncome(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                                      @RequestBody DocumentImportService.IncomeConfirmation input) {
        return imports.registerIncome(user(jwt), session(jwt), id, input);
    }

    @GetMapping("/incomes/{id}")
    public LedgerService.IncomeDocumentReceipt incomeReceipt(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        long incomeId;
        try {
            if (!id.matches("[1-9][0-9]*")) throw new NumberFormatException();
            incomeId = Long.parseLong(id);
        } catch (NumberFormatException error) {
            throw new ApiException(400, "수입 기록 ID를 확인해 주세요.");
        }
        return imports.incomeReceipt(user(jwt), incomeId);
    }

    @PostMapping(path = "/reports/preview", consumes = "multipart/form-data")
    public DocumentImportService.ReportPreview report(@AuthenticationPrincipal Jwt jwt, @RequestParam MultipartFile photo) throws IOException {
        return imports.readReport(user(jwt), session(jwt), DocumentPhoto.readReport(photo));
    }

    @PostMapping("/reports/{id}/save")
    public DocumentImportDrafts.Saved save(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                           @RequestBody DocumentImportService.ReportConfirmation input) {
        return imports.saveReport(user(jwt), session(jwt), id, input);
    }

    @GetMapping("/reports/bills/{billId}")
    public BillReportService.ReportMemo billReport(@AuthenticationPrincipal Jwt jwt, @PathVariable String billId,
                                                 @RequestParam String month) {
        return reports.read(user(jwt), BillInput.id(billId), month);
    }

    @PutMapping("/reports/bills/{billId}")
    public BillReportService.ReportMemo saveBillReport(@AuthenticationPrincipal Jwt jwt, @PathVariable String billId,
                                                     @RequestParam String month, @RequestBody BillReportService.ReportWrite input) {
        return reports.save(user(jwt), session(jwt), BillInput.id(billId), month, input);
    }

    private static long user(Jwt jwt) { return Jwts.userId(jwt); }
    private static long session(Jwt jwt) { return Jwts.sessionId(jwt); }
}
