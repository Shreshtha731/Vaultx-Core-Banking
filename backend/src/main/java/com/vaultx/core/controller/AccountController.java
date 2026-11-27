package com.vaultx.core.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.vaultx.core.dto.AccountResponse;
import com.vaultx.core.dto.AmountRequest;
import com.vaultx.core.dto.TransactionResponse;
import com.vaultx.core.dto.TransferRequest;
import com.vaultx.core.service.BankingService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final BankingService bankingService;

    @GetMapping("/me")
    public ResponseEntity<AccountResponse> getMyAccount(Authentication authentication) {
        return ResponseEntity.ok(bankingService.getMyAccount(authentication.getName()));
    }

    @PostMapping("/deposit")
    public ResponseEntity<TransactionResponse> deposit(
            Authentication authentication,
            @Valid @RequestBody AmountRequest request
    ) {
        return ResponseEntity.ok(bankingService.deposit(authentication.getName(), request));
    }

    @PostMapping("/withdraw")
    public ResponseEntity<TransactionResponse> withdraw(
            Authentication authentication,
            @Valid @RequestBody AmountRequest request
    ) {
        return ResponseEntity.ok(bankingService.withdraw(authentication.getName(), request));
    }

    @PostMapping("/transfer")
    public ResponseEntity<TransactionResponse> transfer(
            Authentication authentication,
            @Valid @RequestBody TransferRequest request
    ) {
        return ResponseEntity.ok(bankingService.transfer(authentication.getName(), request));
    }
}