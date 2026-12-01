import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SerebiiTable } from './serebii-table';

describe('SerebiiTable', () => {
  let component: SerebiiTable;
  let fixture: ComponentFixture<SerebiiTable>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SerebiiTable],
    }).compileComponents();

    fixture = TestBed.createComponent(SerebiiTable);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
