package com.vaultx.core.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vaultx.core.entity.Transaction;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    List<Transaction> findByFromAccountOrToAccountOrderByTimestampDesc(String fromAccount, String toAccount);
}