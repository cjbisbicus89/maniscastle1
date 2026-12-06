import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product, ProductCategory } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(createProductDto: CreateProductDto): Promise<Product> {
    this.logger.log(`Creating product cache: ${createProductDto.erpnextItemCode}`);

    // Check if product cache already exists
    const existingProduct = await this.productRepository.findOne({
      where: { erpnextItemCode: createProductDto.erpnextItemCode },
    });

    if (existingProduct) {
      throw new Error(`Product cache with code ${createProductDto.erpnextItemCode} already exists`);
    }

    const product = this.productRepository.create({
      ...createProductDto,
      currentStock: createProductDto.initialStock || 0,
      minStock: createProductDto.minStock || 10,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // TTL 15 min
    });

    const savedProduct = await this.productRepository.save(product);

    // Emit event for reactive agents
    this.eventEmitter.emit('product.created', {
      product: savedProduct,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Product created successfully: ${savedProduct.id}`);
    return savedProduct;
  }

  async findAll(): Promise<Product[]> {
    this.logger.log('Fetching all products');
    return this.productRepository.find();
  }

  async findByCategory(category: ProductCategory): Promise<Product[]> {
    this.logger.log(`Fetching products by category: ${category}`);
    return this.productRepository.find({ where: { category } });
  }

  async findLowStock(): Promise<Product[]> {
    this.logger.log('Fetching low stock products');
    return this.productRepository
      .createQueryBuilder('product')
      .where('product.currentStock <= product.minStock')
      .getMany();
  }

  async findOne(id: string): Promise<Product | null> {
    this.logger.log(`Fetching product: ${id}`);
    return this.productRepository.findOne({ where: { id } });
  }

  async findByCode(code: string): Promise<Product | null> {
    this.logger.log(`Fetching product by code: ${code}`);
    return this.productRepository.findOne({ where: { erpnextItemCode: code } });
  }

  async updateStock(id: string, quantity: number): Promise<Product> {
    this.logger.log(`Updating stock for product ${id}: ${quantity}`);

    const product = await this.findOne(id);
    if (!product) {
      throw new Error(`Product with ID ${id} not found`);
    }

    const newStock = Number(product.currentStock) + quantity;
    if (newStock < 0) {
      throw new Error('Stock cannot be negative');
    }

    product.currentStock = newStock;
    const updatedProduct = await this.productRepository.save(product);

    // Emit events for reactive agents
    this.eventEmitter.emit('product.stock_updated', {
      product: updatedProduct,
      quantity,
      timestamp: new Date().toISOString(),
    });

    if (updatedProduct.isLowStock()) {
      this.eventEmitter.emit('product.low_stock', {
        product: updatedProduct,
        timestamp: new Date().toISOString(),
      });
    }

    this.logger.log(`Stock updated successfully for product: ${id}`);
    return updatedProduct;
  }

  async remove(id: string): Promise<void> {
    this.logger.log(`Deleting product: ${id}`);
    const result = await this.productRepository.delete(id);
    
    if (result.affected === 0) {
      throw new Error(`Product with ID ${id} not found`);
    }

    this.eventEmitter.emit('product.deleted', {
      productId: id,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Product deleted successfully: ${id}`);
  }
}
