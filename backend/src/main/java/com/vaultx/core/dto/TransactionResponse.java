package com.vaultx.core.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.vaultx.core.entity.TransactionType;

public record TransactionResponse(
        String referenceId,
        String fromAccount,
        String toAccount,
        BigDecimal amount,
        TransactionType type,
        String description,
        LocalDateTime timestamp
) {}