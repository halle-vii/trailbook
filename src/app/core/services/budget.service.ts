import { Injectable, signal, effect } from '@angular/core';
import { StorageService } from './storage.service';
import { Expense, Budget, ExpenseCategory } from '../models/budget.model';

@Injectable({
  providedIn: 'root'
})
export class BudgetService {
  // In-memory storage for now (will be replaced with Supabase)
  private expenses = signal<Expense[]>([]);
  private budgets = signal<Budget[]>([]);

  constructor(private storage: StorageService) {
    this.loadSaved();
    effect(() => this.storage.set('expenses', this.expenses()));
    effect(() => this.storage.set('budgets', this.budgets()));
  }

  private loadSaved(): void {
    const revive = <T extends { createdAt: Date; updatedAt: Date }>(item: T): T => ({
      ...item,
      createdAt: new Date(item.createdAt),
      updatedAt: new Date(item.updatedAt)
    });
    this.expenses.set(this.storage.get<Expense[]>('expenses', []).map(revive));
    this.budgets.set(this.storage.get<Budget[]>('budgets', []).map(revive));
  }

  /**
   * Get all expenses for a trip
   */
  getExpenses(tripId: string): Expense[] {
    return this.expenses().filter(e => e.tripId === tripId);
  }

  /**
   * Get budget for a trip
   */
  getBudget(tripId: string): Budget | undefined {
    return this.budgets().find(b => b.tripId === tripId);
  }

  /**
   * Add new expense
   */
  addExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Expense {
    const newExpense: Expense = {
      ...expense,
      id: this.generateId(),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    this.expenses.update(expenses => [...expenses, newExpense]);
    return newExpense;
  }

  /**
   * Update expense
   */
  updateExpense(id: string, updates: Partial<Expense>): Expense | undefined {
    let updatedExpense: Expense | undefined;
    
    this.expenses.update(expenses => 
      expenses.map(expense => {
        if (expense.id === id) {
          updatedExpense = {
            ...expense,
            ...updates,
            updatedAt: new Date()
          };
          return updatedExpense;
        }
        return expense;
      })
    );
    
    return updatedExpense;
  }

  /**
   * Delete expense
   */
  deleteExpense(id: string): void {
    this.expenses.update(expenses => expenses.filter(e => e.id !== id));
  }

  /**
   * Remove all budget and expense records for a deleted trip
   */
  deleteTripData(tripId: string): void {
    const id = String(tripId);
    this.expenses.update(expenses => expenses.filter(e => String(e.tripId) !== id));
    this.budgets.update(budgets => budgets.filter(b => String(b.tripId) !== id));
  }

  /**
   * Create or update budget
   */
  setBudget(budget: Omit<Budget, 'id' | 'createdAt' | 'updatedAt'>): Budget {
    const existing = this.budgets().find(b => b.tripId === budget.tripId);
    
    if (existing) {
      const updated = {
        ...existing,
        ...budget,
        updatedAt: new Date()
      };
      this.budgets.update(budgets => 
        budgets.map(b => b.tripId === budget.tripId ? updated : b)
      );
      return updated;
    }
    
    const newBudget: Budget = {
      ...budget,
      id: this.generateId(),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    this.budgets.update(budgets => [...budgets, newBudget]);
    return newBudget;
  }

  /**
   * Calculate total spent for a trip
   */
  getTotalSpent(tripId: string): number {
    return this.getExpenses(tripId).reduce((sum, expense) => sum + expense.amount, 0);
  }

  /**
   * Calculate remaining budget
   */
  getRemainingBudget(tripId: string): number {
    const budget = this.getBudget(tripId);
    if (!budget) return 0;
    
    const spent = this.getTotalSpent(tripId);
    return budget.totalAmount - spent;
  }

  /**
   * Get spending percentage
   */
  getSpendingPercentage(tripId: string): number {
    const budget = this.getBudget(tripId);
    if (!budget || budget.totalAmount === 0) return 0;
    
    const spent = this.getTotalSpent(tripId);
    return Math.min((spent / budget.totalAmount) * 100, 100);
  }

  /**
   * Sort expenses by category or alphabetically
   */
  sortExpenses(expenses: Expense[], sortBy: 'category' | 'name'): Expense[] {
    return [...expenses].sort((a, b) => {
      if (sortBy === 'category') {
        return a.category.localeCompare(b.category);
      }
      return a.name.localeCompare(b.name);
    });
  }

  /**
   * Filter expenses by category
   */
  filterByCategory(expenses: Expense[], category: ExpenseCategory | 'all'): Expense[] {
    if (category === 'all') return expenses;
    return expenses.filter(e => e.category === category);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}
