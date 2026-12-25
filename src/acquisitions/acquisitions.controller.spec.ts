import { Test, TestingModule } from '@nestjs/testing';
import { AcquisitionsController } from './acquisitions.controller';
import { AcquisitionsService } from './acquisitions.service';

describe('AcquisitionsController', () => {
  let controller: AcquisitionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcquisitionsController],
      providers: [AcquisitionsService],
    }).compile();

    controller = module.get<AcquisitionsController>(AcquisitionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
