package com.vaultx.core.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vaultx.core.dto.AccountResponse;
import com.vaultx.core.dto.AmountRequest;
import com.vaultx.core.dto.TransactionResponse;
import com.vaultx.core.dto.TransferRequest;
import com.vaultx.core.entity.Account;
import com.vaultx.core.entity.Transaction;
import com.vaultx.core.entity.TransactionType;
import com.vaultx.core.exception.AccountNotFoundException;
import com.vaultx.core.exception.InsufficientBalanceException;
import com.vaultx.core.exception.InvalidOperationException;
import com.vaultx.core.repository.AccountRepository;
import com.vaultx.core.repository.TransactionRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class BankingService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    @Transactional(readOnly = true)
    public AccountResponse getMyAccount(String userEmail) {
        Account account = getAccountByUserEmail(userEmail);
        return toAccountResponse(account);
    }

    @Transactional
    public TransactionResponse deposit(String userEmail, AmountRequest request) {
        Account userAccount = getAccountByUserEmail(userEmail);
        ensureActive(userAccount);

        Account lockedAccount = accountRepository.findByAccountNumberForUpdate(userAccount.getAccountNumber())
                .orElseThrow(() -> new AccountNotFoundException("Account not found"));

        BigDecimal amount = request.amount();
        lockedAccount.setBalance(lockedAccount.getBalance().add(amount));
        accountRepository.save(lockedAccount);

        Transaction tx = Transaction.builder()
                .referenceId(generateReferenceId())
                .fromAccount("EXTERNAL_DEPOSIT")
                .toAccount(lockedAccount.getAccountNumber())
                .amount(amount)
                .type(TransactionType.DEPOSIT)
                .description(defaultDescription(request.description(), "Account deposit"))
                .build();

        return toTransactionResponse(transactionRepository.save(tx));
    }

    @Transactional
    public TransactionResponse withdraw(String userEmail, AmountRequest request) {
        Account userAccount = getAccountByUserEmail(userEmail);
        ensureActive(userAccount);

        Account lockedAccount = accountRepository.findByAccountNumberForUpdate(userAccount.getAccountNumber())
                .orElseThrow(() -> new AccountNotFoundException("Account not found"));

        BigDecimal amount = request.amount();
        if (lockedAccount.getBalance().compareTo(amount) < 0) {
            throw new InsufficientBalanceException("Insufficient balance for withdrawal");
        }

        lockedAccount.setBalance(lockedAccount.getBalance().subtract(amount));
        accountRepository.save(lockedAccount);

        Transaction tx = Transaction.builder()
                .referenceId(generateReferenceId())
                .fromAccount(lockedAccount.getAccountNumber())
                .toAccount("EXTERNAL_WITHDRAWAL")
                .amount(amount)
                .type(TransactionType.WITHDRAWAL)
                .description(defaultDescription(request.description(), "Account withdrawal"))
                .build();

        return toTransactionResponse(transactionRepository.save(tx));
    }

    @Transactional
    public TransactionResponse transfer(String userEmail, TransferRequest request) {
        Account senderAccount = getAccountByUserEmail(userEmail);
        ensureActive(senderAccount);

        String fromAccNum = senderAccount.getAccountNumber();
        String toAccNum = request.toAccountNumber().trim();

        if (fromAccNum.equals(toAccNum)) {
            throw new InvalidOperationException("Cannot transfer funds to the same account");
        }

        String firstLockNum = fromAccNum.compareTo(toAccNum) < 0 ? fromAccNum : toAccNum;
        String secondLockNum = fromAccNum.compareTo(toAccNum) < 0 ? toAccNum : fromAccNum;

        accountRepository.findByAccountNumberForUpdate(firstLockNum)
                .orElseThrow(() -> new AccountNotFoundException("Account not found: " + firstLockNum));
        accountRepository.findByAccountNumberForUpdate(secondLockNum)
                .orElseThrow(() -> new AccountNotFoundException("Account not found: " + secondLockNum));

        Account lockedFrom = accountRepository.findByAccountNumberForUpdate(fromAccNum)
                .orElseThrow(() -> new AccountNotFoundException("Sender account not found"));
        Account lockedTo = accountRepository.findByAccountNumberForUpdate(toAccNum)
                .orElseThrow(() -> new AccountNotFoundException("Recipient account not found"));

        ensureActive(lockedFrom);
        ensureActive(lockedTo);

        BigDecimal amount = request.amount();
        if (lockedFrom.getBalance().compareTo(amount) < 0) {
            throw new InsufficientBalanceException("Insufficient balance for transfer");
        }

        lockedFrom.setBalance(lockedFrom.getBalance().subtract(amount));
        lockedTo.setBalance(lockedTo.getBalance().add(amount));

        accountRepository.save(lockedFrom);
        accountRepository.save(lockedTo);

        Transaction tx = Transaction.builder()
                .referenceId(generateReferenceId())
                .fromAccount(lockedFrom.getAccountNumber())
                .toAccount(lockedTo.getAccountNumber())
                .amount(amount)
                .type(TransactionType.TRANSFER)
                .description(defaultDescription(request.description(), "Fund transfer"))
                .build();

        return toTransactionResponse(transactionRepository.save(tx));
    }

    @Transactional(readOnly = true)
    public List<TransactionResponse> getMyTransactions(String userEmail) {
        Account account = getAccountByUserEmail(userEmail);
        String accNum = account.getAccountNumber();

        return transactionRepository
                .findByFromAccountOrToAccountOrderByTimestampDesc(accNum, accNum)
                .stream()
                .map(this::toTransactionResponse)
                .toList();
    }

    private Account getAccountByUserEmail(String email) {
        return accountRepository.findByUserEmail(email)
                .orElseThrow(() -> new AccountNotFoundException("Banking account not found for user: " + email));
    }

    private void ensureActive(Account account) {
        if (!"ACTIVE".equalsIgnoreCase(account.getStatus())) {
            throw new InvalidOperationException("Account is not active (status: " + account.getStatus() + ")");
        }
    }

    private String generateReferenceId() {
        return "VTX-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private String defaultDescription(String provided, String fallback) {
        return (provided == null || provided.isBlank()) ? fallback : provided.trim();
    }

    private AccountResponse toAccountResponse(Account account) {
        return new AccountResponse(
                account.getAccountNumber(),
                account.getUser().getFullName(),
                account.getUser().getEmail(),
                account.getBalance(),
                account.getStatus(),
                account.getCreatedAt()
        );
    }

    private TransactionResponse toTransactionResponse(Transaction tx) {
        return new TransactionResponse(
                tx.getReferenceId(),
                tx.getFromAccount(),
                tx.getToAccount(),
                tx.getAmount(),
                tx.getType(),
                tx.getDescription(),
                tx.getTimestamp()
        );
    }
}