package com.vaultx.core.dto;

import java.math.BigDecimal;

public record AuthResponse(
        String token,
        String tokenType,
        String email,
        String fullName,
        String role,
        String accountNumber,
        BigDecimal balance
) {}
