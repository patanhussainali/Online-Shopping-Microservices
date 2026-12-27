package com.ecommerce.product.service;

import com.ecommerce.product.dto.*;
import com.ecommerce.product.entity.Product;
import com.ecommerce.product.exception.ProductNotFoundException;
import com.ecommerce.product.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@Transactional
public class ProductService {
    private final ProductRepository repository;
    public ProductService(ProductRepository repository) { this.repository = repository; }

    public ProductResponse create(ProductRequest request) {
        Product product = new Product();
        copy(request, product);
        return ProductResponse.from(repository.save(product));
    }
    @Transactional(readOnly = true)
    public List<ProductResponse> findAll() {
        return repository.findAll().stream().map(ProductResponse::from).toList();
    }
    @Transactional(readOnly = true)
    public ProductResponse findById(Long id) { return ProductResponse.from(find(id)); }
    public ProductResponse update(Long id, ProductRequest request) {
        Product product = find(id);
        copy(request, product);
        return ProductResponse.from(product);
    }
    public void delete(Long id) { repository.delete(find(id)); }
    private Product find(Long id) {
        return repository.findById(id).orElseThrow(() -> new ProductNotFoundException(id));
    }
    private void copy(ProductRequest request, Product product) {
        product.setName(request.name());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setQuantity(request.quantity());
    }
}
