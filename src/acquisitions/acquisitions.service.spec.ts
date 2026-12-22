import { Test, TestingModule } from '@nestjs/testing';
import { AcquisitionsService } from './acquisitions.service';

describe('AcquisitionsService', () => {
  let service: AcquisitionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AcquisitionsService],
    }).compile();

    service = module.get<AcquisitionsService>(AcquisitionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
