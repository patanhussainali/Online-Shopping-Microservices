CREATE DATABASE IF NOT EXISTS productdb CHARACTER SET utf8mb4;
USE productdb;
CREATE TABLE IF NOT EXISTS products (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    quantity INT NOT NULL,
    created_date TIMESTAMP(6) NOT NULL,
    CONSTRAINT chk_product_price CHECK (price > 0),
    CONSTRAINT chk_product_quantity CHECK (quantity >= 0)
);
