import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BudgetTab } from './budget-tab';

describe('BudgetTab', () => {
  let component: BudgetTab;
  let fixture: ComponentFixture<BudgetTab>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetTab]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BudgetTab);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
