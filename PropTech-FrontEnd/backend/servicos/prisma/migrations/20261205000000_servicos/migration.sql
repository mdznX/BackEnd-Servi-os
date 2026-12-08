-- CreateTable
CREATE TABLE `area_comum` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `area_comum_nome` VARCHAR(160) NOT NULL,
    `area_comum_descricao` TEXT NULL,
    `area_comum_capacidade` INTEGER NOT NULL,
    `area_comum_status` TINYINT NOT NULL DEFAULT 1,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reserva` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `area_comum_id` INTEGER NOT NULL,
    `reserva_morador_id` INTEGER NOT NULL,
    `morador_nome` VARCHAR(160) NULL,
    `reserva_data_reserva` CHAR(10) NOT NULL,
    `reserva_horario_inicio` CHAR(5) NOT NULL,
    `reserva_horario_fim` CHAR(5) NOT NULL,
    `reserva_tipo` VARCHAR(16) NOT NULL DEFAULT 'PENDENTE',
    `reserva_status` TINYINT NOT NULL DEFAULT 1,

    INDEX `reserva_area_comum_id_reserva_data_reserva_reserva_status_idx`(`area_comum_id`, `reserva_data_reserva`, `reserva_status`),
    INDEX `reserva_reserva_morador_id_idx`(`reserva_morador_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ocorrencia` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ocorrencia_morador_id` INTEGER NOT NULL,
    `morador_nome` VARCHAR(160) NULL,
    `ocorrencia_titulo` VARCHAR(255) NOT NULL,
    `ocorrencia_descricao` TEXT NOT NULL,
    `ocorrencia_data_ocorrencia` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ocorrencia_tipo` VARCHAR(16) NOT NULL DEFAULT 'ABERTA',
    `ocorrencia_status` TINYINT NOT NULL DEFAULT 1,

    INDEX `ocorrencia_ocorrencia_morador_id_idx`(`ocorrencia_morador_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `manutencao` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ocorrencia_id` INTEGER NOT NULL,
    `manutencao_descricao` TEXT NOT NULL,
    `manutencao_responsavel` VARCHAR(255) NOT NULL,
    `manutencao_data_solicitacao` CHAR(10) NOT NULL,
    `manutencao_data_conclusao` CHAR(10) NULL,
    `manutencao_tipo` VARCHAR(16) NOT NULL DEFAULT 'PENDENTE',
    `manutencao_status` TINYINT NOT NULL DEFAULT 1,

    INDEX `manutencao_ocorrencia_id_idx`(`ocorrencia_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `avisos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `avisos_titulo` VARCHAR(255) NOT NULL,
    `avisos_mensagem` TEXT NOT NULL,
    `avisos_data_publicacao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `avisos_data_expiracao` CHAR(10) NULL,
    `avisos_status` TINYINT NOT NULL DEFAULT 1,

    INDEX `avisos_avisos_status_avisos_data_expiracao_idx`(`avisos_status`, `avisos_data_expiracao`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `reserva` ADD CONSTRAINT `reserva_area_comum_id_fkey` FOREIGN KEY (`area_comum_id`) REFERENCES `area_comum`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `manutencao` ADD CONSTRAINT `manutencao_ocorrencia_id_fkey` FOREIGN KEY (`ocorrencia_id`) REFERENCES `ocorrencia`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

