package com.vaultx.core.service;

import java.math.BigDecimal;
import java.security.SecureRandom;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vaultx.core.dto.AuthResponse;
import com.vaultx.core.dto.LoginRequest;
import com.vaultx.core.dto.RegisterRequest;
import com.vaultx.core.entity.Account;
import com.vaultx.core.entity.Role;
import com.vaultx.core.entity.User;
import com.vaultx.core.exception.DuplicateResourceException;
import com.vaultx.core.repository.AccountRepository;
import com.vaultx.core.repository.UserRepository;
import com.vaultx.core.security.CustomUserDetailsService;
import com.vaultx.core.security.JwtService;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = User.builder()
                .fullName(request.fullName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.password()))
                .role(Role.ROLE_USER)
                .build();

        Account account = Account.builder()
                .accountNumber(generateUniqueAccountNumber())
                .balance(BigDecimal.ZERO)
                .status("ACTIVE")
                .user(user)
                .build();

        user.setAccount(account);
        User savedUser = userRepository.save(user);

        UserDetails userDetails = userDetailsService.loadUserByUsername(savedUser.getEmail());
        String token = jwtService.generateToken(userDetails, savedUser.getRole().name());

        return new AuthResponse(
                token,
                "Bearer",
                savedUser.getEmail(),
                savedUser.getFullName(),
                savedUser.getRole().name(),
                savedUser.getAccount().getAccountNumber(),
                savedUser.getAccount().getBalance()
        );
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new DuplicateResourceException("User record inconsistent"));

        Account account = accountRepository.findByUserEmail(normalizedEmail)
                .orElseThrow(() -> new DuplicateResourceException("Account record not found"));

        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getEmail());
        String token = jwtService.generateToken(userDetails, user.getRole().name());

        return new AuthResponse(
                token,
                "Bearer",
                user.getEmail(),
                user.getFullName(),
                user.getRole().name(),
                account.getAccountNumber(),
                account.getBalance()
        );
    }

    private String generateUniqueAccountNumber() {
        String candidate;
        do {
            StringBuilder sb = new StringBuilder(16);
            sb.append((char) ('1' + RANDOM.nextInt(9)));
            for (int i = 1; i < 16; i++) {
                sb.append((char) ('0' + RANDOM.nextInt(10)));
            }
            candidate = sb.toString();
        } while (accountRepository.existsByAccountNumber(candidate));
        return candidate;
    }
}