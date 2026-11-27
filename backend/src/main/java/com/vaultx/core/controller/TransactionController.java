package com.vaultx.core.controller;

import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.vaultx.core.dto.TransactionResponse;
import com.vaultx.core.service.BankingService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final BankingService bankingService;

    @GetMapping
    public List<TransactionResponse> getMyTransactions(Authentication authentication) {
        return bankingService.getMyTransactions(authentication.getName());
    }
}