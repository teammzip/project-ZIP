package com.zip.backend.ledger;

import com.zip.backend.ledger.LedgerCategoryService.Change;
import com.zip.backend.ledger.LedgerCategoryService.Selection;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/me/ledger-categories")
public class LedgerCategoriesController {
    private final LedgerCategoryService categories;

    public LedgerCategoriesController(LedgerCategoryService categories) {
        this.categories = categories;
    }

    @GetMapping
    public Selection read(@AuthenticationPrincipal Jwt jwt, @RequestParam String scope) {
        return categories.read(Jwts.userId(jwt), scope);
    }

    @PostMapping
    public Selection change(@AuthenticationPrincipal Jwt jwt, @RequestParam String scope, @RequestBody Change change) {
        return categories.change(Jwts.userId(jwt), Jwts.sessionId(jwt), scope, change);
    }
}
