-- MySQL Database Schema for DevOps Optimizer Dashboard
-- Target Database: devops_optimizer

CREATE DATABASE IF NOT EXISTS devops_optimizer
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE devops_optimizer;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(80) NOT NULL DEFAULT 'DevOps Engineer',
    organization VARCHAR(120) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    token_version INT NOT NULL DEFAULT 1,
    last_login_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pipeline_runs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    run_id VARCHAR(64) NOT NULL UNIQUE,
    workflow_name VARCHAR(150) NOT NULL,
    branch VARCHAR(150) NOT NULL,
    commit_sha VARCHAR(64) NOT NULL,
    status VARCHAR(20) NOT NULL,
    duration INT NOT NULL DEFAULT 0,
    trigger_type VARCHAR(50) NOT NULL DEFAULT 'push',
    execution_date DATETIME NOT NULL,
    failure_message TEXT NULL,
    execution_logs TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pipeline_runs_run_id (run_id),
    INDEX idx_pipeline_runs_workflow (workflow_name),
    INDEX idx_pipeline_runs_branch (branch),
    INDEX idx_pipeline_runs_status (status),
    INDEX idx_pipeline_runs_execution_date (execution_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pipeline_stages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pipeline_run_id INT NOT NULL,
    stage_name VARCHAR(100) NOT NULL,
    duration INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pipeline_stages_run_id (pipeline_run_id),
    INDEX idx_pipeline_stages_stage_name (stage_name),
    CONSTRAINT fk_pipeline_stages_run
        FOREIGN KEY (pipeline_run_id) REFERENCES pipeline_runs(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS optimization_recommendations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    stage VARCHAR(100) NOT NULL,
    priority VARCHAR(20) NOT NULL,
    problem TEXT NOT NULL,
    metric VARCHAR(150) NOT NULL,
    recommended_action TEXT NOT NULL,
    expected_benefit VARCHAR(200) NOT NULL,
    reviewed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_opt_rec_stage (stage),
    INDEX idx_opt_rec_priority (priority),
    INDEX idx_opt_rec_reviewed (reviewed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mutation_tests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    mutation_expression TEXT NOT NULL,
    result VARCHAR(20) NOT NULL,
    test_name VARCHAR(255) NOT NULL,
    duration FLOAT NOT NULL DEFAULT 0.0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mutation_file (file_name),
    INDEX idx_mutation_result (result)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pipeline_metrics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pipeline_run_id INT NOT NULL,
    stage_name VARCHAR(100) NOT NULL,
    avg_duration FLOAT NOT NULL DEFAULT 0.0,
    failure_rate FLOAT NOT NULL DEFAULT 0.0,
    total_runs INT NOT NULL DEFAULT 0,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pipeline_metrics_run_id (pipeline_run_id),
    INDEX idx_pipeline_metrics_stage_name (stage_name),
    INDEX idx_pipeline_metrics_recorded_at (recorded_at),
    CONSTRAINT fk_pipeline_metrics_run
        FOREIGN KEY (pipeline_run_id) REFERENCES pipeline_runs(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS optimization_comparisons (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stage_name VARCHAR(100) NOT NULL DEFAULT 'Total Pipeline',
    baseline_duration FLOAT NOT NULL,
    optimized_duration FLOAT NOT NULL,
    time_saved FLOAT NOT NULL,
    improvement_percentage FLOAT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_opt_comp_stage (stage_name),
    INDEX idx_opt_comp_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL UNIQUE,
    api_base_url VARCHAR(255) NOT NULL DEFAULT 'http://localhost:5000/api',
    theme VARCHAR(30) NOT NULL DEFAULT 'system',
    auto_refresh BOOLEAN NOT NULL DEFAULT FALSE,
    refresh_interval INT NOT NULL DEFAULT 30,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_app_settings_user_id (user_id),
    CONSTRAINT fk_app_settings_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
