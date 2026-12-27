import { Component, Input, computed, signal, effect, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BudgetService } from '../../../core/services/budget.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { 
  Expense, 
  ExpenseCategory, 
  EXPENSE_CATEGORIES, 
  CATEGORY_ICONS, 
  CATEGORY_COLORS 
} from '../../../core/models/budget.model';

interface Trip {
  id: string;
  title: string;
  flag: string;
  startDate: string;
  endDate: string;
}

type SortBy = 'category' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc';

@Component({
  selector: 'app-budget-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './budget-tab.html',
  styleUrl: './budget-tab.css'
})
export class BudgetTab {
  @Input() trip!: Trip;

  // State
  sortBy = signal<SortBy>('category');
  displayCurrency = signal<string>('PHP');
  isLoadingRates = signal<boolean>(true);
  openMenuId = signal<string | null>(null);
  editingId = signal<string | null>(null);
  sortMenuOpen = signal<boolean>(false);
  emojiPickerOpen = signal<boolean>(false);
  editForm: {
    name: string;
    date: string;
    link: string;
    emoji: string;
    category: ExpenseCategory;
    amount: number | null;
    currency: string;
    paidBy: string;
    splitWithText: string;
  } = {
    name: '',
    date: '',
    link: '',
    emoji: '',
    category: 'Miscellaneous',
    amount: null,
    currency: 'PHP',
    paidBy: '',
    splitWithText: ''
  };

  /** All unique traveler names mentioned in this trip's split expenses */
  knownTravelers = computed(() => {
    const names = new Set<string>();
    for (const e of this.budgetService.getExpenses(this.trip.id)) {
      if (e.paidBy?.trim()) names.add(e.paidBy.trim());
      for (const p of e.splitWith ?? []) {
        if (p.trim()) names.add(p.trim());
      }
    }
    return Array.from(names);
  });

  hasSplitExpenses = computed(() =>
    this.budgetService.getExpenses(this.trip.id).some(e => e.paidBy && e.splitWith && e.splitWith.length > 0)
  );

  /** Minimal "who owes whom" settlements converted into displayCurrency */
  settlements = computed(() => {
    const balances = new Map<string, number>();
    const expenses = this.budgetService.getExpenses(this.trip.id);

    for (const e of expenses) {
      const payer = e.paidBy?.trim();
      const participants = (e.splitWith ?? []).map(s => s.trim()).filter(Boolean);
      if (!payer || participants.length === 0) continue;

      const amount = this.getConvertedAmount(e);
      if (amount <= 0) continue;

      balances.set(payer, (balances.get(payer) ?? 0) + amount);
      const share = amount / participants.length;
      for (const person of participants) {
        balances.set(person, (balances.get(person) ?? 0) - share);
      }
    }

    const debtors: { name: string; amount: number }[] = [];
    const creditors: { name: string; amount: number }[] = [];

    for (const [name, net] of balances.entries()) {
      if (net < -0.01) debtors.push({ name, amount: -net });
      else if (net > 0.01) creditors.push({ name, amount: net });
    }

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const transfers: { from: string; to: string; amount: number }[] = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amount, creditors[j].amount);
      if (pay > 0.01) {
        transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: pay });
      }
      debtors[i].amount -= pay;
      creditors[j].amount -= pay;
      if (debtors[i].amount <= 0.01) i++;
      if (creditors[j].amount <= 0.01) j++;
    }
    return transfers;
  });

  categories = EXPENSE_CATEGORIES;
  sortOptions: { value: SortBy; label: string }[] = [
    { value: 'category', label: 'Category' },
    { value: 'name-asc', label: 'Alphabetical (A–Z)' },
    { value: 'name-desc', label: 'Alphabetical (Z–A)' },
    { value: 'price-asc', label: 'Price (low to high)' },
    { value: 'price-desc', label: 'Price (high to low)' }
  ];
  emojiGroups: { name: string; items: { emoji: string; label: string }[] }[] = [
    { name: 'Stay', items: [{ emoji: '🏨', label: 'Hotel' }, { emoji: '🏠', label: 'House' }, { emoji: '🛏️', label: 'Bed' }, { emoji: '⛺', label: 'Camping' }] },
    { name: 'Food & Drink', items: [{ emoji: '🍴', label: 'Restaurant' }, { emoji: '🍜', label: 'Noodles' }, { emoji: '🍣', label: 'Sushi' }, { emoji: '🍕', label: 'Pizza' }, { emoji: '🍔', label: 'Burger' }, { emoji: '🍦', label: 'Dessert' }, { emoji: '☕', label: 'Coffee' }, { emoji: '🍺', label: 'Drinks' }] },
    { name: 'Transport', items: [{ emoji: '🚆', label: 'Train' }, { emoji: '🚌', label: 'Bus' }, { emoji: '🚕', label: 'Taxi' }, { emoji: '✈️', label: 'Flight' }, { emoji: '🚢', label: 'Ferry' }, { emoji: '🚲', label: 'Bike' }, { emoji: '⛽', label: 'Fuel' }, { emoji: '🅿️', label: 'Parking' }] },
    { name: 'Activities', items: [{ emoji: '🏛️', label: 'Sightseeing' }, { emoji: '🎟️', label: 'Tickets' }, { emoji: '🎡', label: 'Theme park' }, { emoji: '🎭', label: 'Show' }, { emoji: '🏖️', label: 'Beach' }, { emoji: '⛰️', label: 'Hiking' }, { emoji: '📸', label: 'Photos' }] },
    { name: 'Shopping & Other', items: [{ emoji: '🛍️', label: 'Shopping' }, { emoji: '🛒', label: 'Groceries' }, { emoji: '🎁', label: 'Gifts' }, { emoji: '💊', label: 'Health' }, { emoji: '📱', label: 'Phone / SIM' }, { emoji: '💳', label: 'Fees' }, { emoji: '🧳', label: 'Luggage' }, { emoji: '📋', label: 'Other' }] },
  ];
  currentSortLabel = computed(() => this.sortOptions.find(o => o.value === this.sortBy())?.label ?? 'Sort');
  
  // Currency exchange state (writable signals)
  selectedFromCurrency = signal<string>('PHP');
  selectedToCurrency = signal<string>('JPY');
  fromAmount = signal<number>(1);
  
  // Computed values
  budget = computed(() => this.budgetService.getBudget(this.trip.id));
  expenses = computed(() => {
    const tripExpenses = this.budgetService.getExpenses(this.trip.id);
    const sort = this.sortBy();
    if (sort === 'category' || sort === 'name-asc') {
      return this.budgetService.sortExpenses(tripExpenses, sort === 'category' ? 'category' : 'name');
    }
    if (sort === 'name-desc') {
      return this.budgetService.sortExpenses(tripExpenses, 'name').reverse();
    }
    const dir = sort === 'price-asc' ? 1 : -1;
    return [...tripExpenses].sort((a, b) => dir * (this.getConvertedAmount(a) - this.getConvertedAmount(b)));
  });
  
  // Spent total, with every expense converted into the budget's currency
  spentInBudgetCurrency = computed(() => {
    const budget = this.budget();
    const expenses = this.budgetService.getExpenses(this.trip.id);
    const target = budget?.currency ?? this.displayCurrency();
    return expenses.reduce((sum, e) =>
      sum + (e.currency === target ? e.amount : this.currencyService.convert(e.amount, e.currency, target)), 0);
  });
  private toDisplay(amountInBudgetCurrency: number): number {
    const budget = this.budget();
    const from = budget?.currency ?? this.displayCurrency();
    const to = this.displayCurrency();
    return from === to ? amountInBudgetCurrency : this.currencyService.convert(amountInBudgetCurrency, from, to);
  }
  totalBudgetDisplay = computed(() => this.toDisplay(this.budget()?.totalAmount ?? 0));
  totalSpent = computed(() => this.toDisplay(this.spentInBudgetCurrency()));
  remainingBudget = computed(() => this.toDisplay((this.budget()?.totalAmount ?? 0) - this.spentInBudgetCurrency()));
  spendingPercentage = computed(() => {
    const total = this.budget()?.totalAmount ?? 0;
    const spent = this.spentInBudgetCurrency();
    if (total <= 0) return spent > 0 ? 100 : 0;
    return Math.min((spent / total) * 100, 100);
  });
  isOverBudget = computed(() => {
    const budget = this.budget();
    return !!budget && this.spentInBudgetCurrency() > budget.totalAmount;
  });

  // Budget editing
  editingBudget = signal<boolean>(false);
  budgetForm: { amount: number | null; currency: string } = { amount: null, currency: 'PHP' };
  budgetAmountText = '';
  expenseAmountText = '';
  fromAmountText = '1';

  formatWithCommas(value: number | null): string {
    return value === null ? '' : value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  private parseFormattedAmount(input: HTMLInputElement): { text: string; value: number | null } {
    // keep digits and a single decimal point (max 2 decimals)
    let raw = input.value.replace(/[^\d.]/g, '');
    const dot = raw.indexOf('.');
    if (dot !== -1) {
      raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    }
    const [intPart, decPart] = raw.split('.');
    const formattedInt = intPart ? Number(intPart).toLocaleString('en-US') : '';
    const text = decPart !== undefined ? `${formattedInt || '0'}.${decPart}` : formattedInt;
    input.value = text;
    return { text, value: raw && raw !== '.' ? parseFloat(raw) : null };
  }

  onBudgetAmountInput(event: Event): void {
    const { text, value } = this.parseFormattedAmount(event.target as HTMLInputElement);
    this.budgetAmountText = text;
    this.budgetForm.amount = value;
  }

  onExpenseAmountInput(event: Event): void {
    const { text, value } = this.parseFormattedAmount(event.target as HTMLInputElement);
    this.expenseAmountText = text;
    this.editForm.amount = value;
  }

  onFromAmountInput(event: Event): void {
    const { text, value } = this.parseFormattedAmount(event.target as HTMLInputElement);
    this.fromAmountText = text;
    this.updateFromAmount(value ?? 0);
  }
  
  toAmount = computed(() => {
    const from = this.fromAmount();
    const fromCurrency = this.selectedFromCurrency();
    const toCurrency = this.selectedToCurrency();
    return this.currencyService.convert(from, fromCurrency, toCurrency);
  });

  // Helper properties
  categoryIcons = CATEGORY_ICONS;
  categoryColors = CATEGORY_COLORS;
  
  get currencies() {
    return this.currencyService.popularCurrencies;
  }
  
  get exchangeData() {
    return this.currencyService.exchangeData;
  }

  constructor(
    public budgetService: BudgetService,
    public currencyService: CurrencyService,
    private cdr: ChangeDetectorRef
  ) {
    // Fetch exchange rates on component init
    this.isLoadingRates.set(true);
    this.currencyService.fetchExchangeRates('PHP').subscribe({
      next: (data) => {
        console.log('Exchange rates loaded successfully:', data);
        this.isLoadingRates.set(false);
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load exchange rates:', err);
        this.isLoadingRates.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  startEditBudget(): void {
    const b = this.budget();
    this.budgetForm = { amount: b?.totalAmount ?? null, currency: b?.currency ?? this.displayCurrency() };
    this.budgetAmountText = this.formatWithCommas(this.budgetForm.amount);
    this.editingBudget.set(true);
  }

  saveBudget(): void {
    if (this.budgetForm.amount === null || this.budgetForm.amount < 0) return;
    this.budgetService.setBudget({
      tripId: this.trip.id,
      totalAmount: this.budgetForm.amount,
      currency: this.budgetForm.currency
    });
    this.editingBudget.set(false);
  }

  cancelEditBudget(): void {
    this.editingBudget.set(false);
  }

  // Two user-chosen currencies the budget can be switched between
  currencyPair = signal<[string, string]>(['PHP', 'JPY']);
  activeSlot = signal<0 | 1>(0);

  setPairCurrency(slot: 0 | 1, code: string): void {
    const pair: [string, string] = [...this.currencyPair()] as [string, string];
    pair[slot] = code;
    this.currencyPair.set(pair);
    if (this.activeSlot() === slot) this.displayCurrency.set(code);
  }

  switchCurrency(): void {
    const next: 0 | 1 = this.activeSlot() === 0 ? 1 : 0;
    this.activeSlot.set(next);
    this.displayCurrency.set(this.currencyPair()[next]);
  }

  toggleSortMenu(event: Event): void {
    event.stopPropagation();
    this.openMenuId.set(null);
    this.sortMenuOpen.update(v => !v);
  }

  setSort(value: SortBy): void {
    this.sortBy.set(value);
    this.sortMenuOpen.set(false);
  }

  toggleEmojiPicker(event: Event): void {
    event.stopPropagation();
    this.emojiPickerOpen.update(v => !v);
  }

  pickEmoji(emoji: string): void {
    this.editForm.emoji = emoji;
    this.emojiPickerOpen.set(false);
  }

  startAdd(event: Event): void {
    event.stopPropagation();
    this.closeMenu();
    this.editForm = {
      name: '', date: '', link: '', emoji: '',
      category: 'Miscellaneous', amount: null, currency: this.displayCurrency(),
      paidBy: '', splitWithText: ''
    };
    this.expenseAmountText = '';
    this.editingId.set('new');
  }

  canSave(): boolean {
    if (!this.editForm.name.trim()) return false;
    if (this.editingId() === 'new') {
      return this.editForm.amount !== null && this.editForm.amount >= 0;
    }
    return true;
  }

  /**
   * Convert all expenses to selected display currency
   */
  convertAllExpenses(): void {
    // This will be implemented to convert all expense displays
    // For now, just toggle the display currency
    const current = this.displayCurrency();
    const newCurrency = current === 'PHP' ? 'JPY' : 'PHP';
    this.displayCurrency.set(newCurrency);
  }

  /**
   * Get expense amount in display currency
   */
  getConvertedAmount(expense: Expense): number {
    const displayCurr = this.displayCurrency();
    if (expense.currency === displayCurr) {
      return expense.amount;
    }
    return this.currencyService.convert(expense.amount, expense.currency, displayCurr);
  }

  /**
   * Format amount with currency
   */
  formatAmount(amount: number, currency: string = this.displayCurrency()): string {
    return this.currencyService.formatAmount(amount, currency);
  }

  /**
   * Refresh exchange rates
   */
  refreshRates(): void {
    const baseCurrency = this.displayCurrency();
    this.currencyService.fetchExchangeRates(baseCurrency).subscribe({
      next: () => console.log('Exchange rates updated'),
      error: (err) => console.error('Failed to update rates:', err)
    });
  }

  /**
   * Swap currencies in exchange calculator
   */
  swapCurrencies(): void {
    const from = this.selectedFromCurrency();
    const to = this.selectedToCurrency();
    this.selectedFromCurrency.set(to);
    this.selectedToCurrency.set(from);
  }
  
  /**
   * Update from currency
   */
  updateFromCurrency(value: string): void {
    this.selectedFromCurrency.set(value);
    this.cdr.markForCheck();
  }
  
  /**
   * Update to currency
   */
  updateToCurrency(value: string): void {
    this.selectedToCurrency.set(value);
    this.cdr.markForCheck();
  }
  
  /**
   * Update from amount
   */
  updateFromAmount(value: number): void {
    console.log('Updating from amount:', value);
    this.fromAmount.set(value);
    console.log('From amount signal:', this.fromAmount());
    console.log('To amount computed:', this.toAmount());
    this.cdr.markForCheck();
  }

  /**
   * Get category icon
   */
  getCategoryIcon(category: ExpenseCategory): string {
    return this.categoryIcons[category];
  }

  /**
   * Display emoji for an expense (custom emoji or category default)
   */
  getExpenseEmoji(expense: Expense): string {
    return expense.emoji || this.categoryIcons[expense.category];
  }

  /**
   * Get category color classes
   */
  getCategoryColor(category: ExpenseCategory): string {
    return this.categoryColors[category];
  }

  /**
   * Toggle expense menu
   */
  toggleMenu(expenseId: string, event: Event): void {
    event.stopPropagation();
    this.openMenuId.update(id => id === expenseId ? null : expenseId);
  }

  /**
   * Close menu when clicking outside
   */
  @HostListener('document:click')
  closeMenu(): void {
    this.openMenuId.set(null);
    this.sortMenuOpen.set(false);
    this.emojiPickerOpen.set(false);
  }

  /**
   * Edit expense
   */
  editExpense(expense: Expense): void {
    this.editForm = {
      name: expense.name,
      date: expense.date ?? '',
      link: expense.link ?? '',
      emoji: expense.emoji ?? '',
      category: expense.category,
      amount: expense.amount,
      currency: expense.currency,
      paidBy: expense.paidBy ?? '',
      splitWithText: (expense.splitWith ?? []).join(', ')
    };
    this.editingId.set(expense.id);
    this.closeMenu();
  }

  addTravelerToSplit(name: string): void {
    const current = this.editForm.splitWithText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (!current.includes(name)) {
      this.editForm.splitWithText = [...current, name].join(', ');
    }
  }

  saveEdit(): void {
    if (!this.canSave()) return;
    const id = this.editingId();
    const splitWith = Array.from(
      new Set(
        this.editForm.splitWithText
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      )
    );
    const paidBy = this.editForm.paidBy.trim() || undefined;
    const fields = {
      name: this.editForm.name.trim(),
      date: this.editForm.date.trim() || undefined,
      link: this.editForm.link.trim() || undefined,
      emoji: this.editForm.emoji.trim() || undefined,
      paidBy,
      splitWith: splitWith.length > 0 ? splitWith : undefined
    };
    if (id === 'new') {
      this.budgetService.addExpense({
        tripId: this.trip.id,
        ...fields,
        category: this.editForm.category,
        amount: this.editForm.amount ?? 0,
        currency: this.editForm.currency
      });
    } else if (id) {
      this.budgetService.updateExpense(id, fields);
    }
    this.editingId.set(null);
    this.emojiPickerOpen.set(false);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.emojiPickerOpen.set(false);
  }

  /**
   * Delete expense
   */
  deleteExpense(expenseId: string): void {
    if (confirm('Are you sure you want to delete this expense?')) {
      this.budgetService.deleteExpense(expenseId);
      console.log('Deleted expense:', expenseId);
    }
    this.closeMenu();
  }

  /**
   * Get hover background color for menu button based on category
   */
  getMenuHoverColor(category: ExpenseCategory): string {
    const hoverColors: Record<ExpenseCategory, string> = {
      'Accommodation': 'hover:bg-orange-100',
      'Food': 'hover:bg-yellow-100',
      'Transportation': 'hover:bg-green-100',
      'Attractions': 'hover:bg-cyan-100',
      'Miscellaneous': 'hover:bg-purple-100'
    };
    return hoverColors[category];
  }
}
