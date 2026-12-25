import { TestBed } from '@angular/core/testing';
import { UnsplashService } from './unsplash.service';
import { provideHttpClient } from '@angular/common/http';

describe('UnsplashService', () => {
  let service: UnsplashService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient()]
    });
    service = TestBed.inject(UnsplashService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
