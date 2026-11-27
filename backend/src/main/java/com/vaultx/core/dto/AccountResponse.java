package com.vaultx.core.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AccountResponse(
        String accountNumber,
        String ownerName,
        String ownerEmail,
        BigDecimal balance,
        String status,
        LocalDateTime createdAt
) {}