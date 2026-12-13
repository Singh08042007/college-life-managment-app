import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import CurrencySelector from './CurrencySelector';
import {
  Plus,
  DollarSign,
  ShoppingCart,
  Home,
  Car,
  Utensils,
  Gamepad2,
  GraduationCap,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  PieChart,
  IndianRupee,
} from 'lucide-react';
import { encryptField, decryptField } from '@/lib/crypto';
import { secureStorage } from '@/lib/secureStorage';
import { getCurrencySymbol } from '@/lib/currency';
import {
  budgetCategorySchema,
  budgetSchema,
  expenseSchema,
  isValidHexColor,
  getFirstZodError,
} from '@/lib/validation';

interface BudgetCategory {
  id: string;
  name: string;
  color: string;
  icon: string;
  user_id: string;
  created_at: string | null;
  updated_at: string | null;
}

interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  amount: number;
  period: string;
  start_date: string;
  end_date: string;
  created_at: string | null;
  updated_at: string | null;
}

interface Expense {
  id: string;
  user_id: string;
  category_id: string;
  amount: number;
  description: string;
  date: string;
  receipt_url?: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface BudgetManagerProps {
  userId: string;
  onStatsUpdate: () => void;
}

const iconMap = {
  DollarSign,
  ShoppingCart,
  Home,
  Car,
  Utensils,
  Gamepad2,
  GraduationCap,
  IndianRupee,
};

const BudgetManager = ({ userId, onStatsUpdate }: BudgetManagerProps) => {
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [currency, setCurrency] = useState('USD');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [isAddingBudget, setIsAddingBudget] = useState(false);
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  const [categoryForm, setCategoryForm] = useState({
    name: '',
    color: '#4F46E5',
    icon: 'DollarSign',
  });

  const [budgetForm, setBudgetForm] = useState({
    category_id: '',
    amount: '',
    period: 'monthly',
    start_date: '',
    end_date: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    category_id: '',
    amount: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
  });

  const fetchCategories = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('budget_categories')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCategories(data || []);
    } catch {
      toast.error('Failed to fetch categories');
    }
  }, [userId]);

  const fetchBudgets = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('budgets')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBudgets(data || []);
    } catch {
      toast.error('Failed to fetch budgets');
    }
  }, [userId]);

  const fetchExpenses = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false });

      if (error) throw error;

      const decrypted = await Promise.all(
        (data || []).map(async (expense) => ({
          ...expense,
          description: await decryptField(
            expense.description,
            userId,
            'expenses:description'
          ),
        }))
      );
      setExpenses(decrypted);
    } catch {
      toast.error('Failed to fetch expenses');
    }
  }, [userId]);

  useEffect(() => {
    fetchCategories();
    fetchBudgets();
    fetchExpenses();

    secureStorage.getItem('currency').then((savedCurrency) => {
      if (savedCurrency) {
        setCurrency(savedCurrency);
      }
    });
  }, [fetchCategories, fetchBudgets, fetchExpenses]);

  const currencySymbol = getCurrencySymbol(currency);

  const handleCurrencyChange = (newCurrency: string) => {
    setCurrency(newCurrency);
    void secureStorage.setItem('currency', newCurrency);
  };

  const handleAddCategory = async () => {
    const parsed = budgetCategorySchema.safeParse(categoryForm);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    try {
      const { data, error } = await supabase
        .from('budget_categories')
        .insert([
          {
            name: parsed.data.name,
            color: parsed.data.color,
            icon: parsed.data.icon,
            user_id: userId,
          },
        ])
        .select();

      if (error) throw error;
      if (data?.[0]) {
        setCategories((prev) => [data[0], ...prev]);
      }
      setCategoryForm({ name: '', color: '#4F46E5', icon: 'DollarSign' });
      setIsAddingCategory(false);
      toast.success('Category added successfully');
      onStatsUpdate();
    } catch {
      toast.error('Failed to add category');
    }
  };

  const handleAddBudget = async () => {
    const parsed = budgetSchema.safeParse(budgetForm);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    try {
      const { data, error } = await supabase
        .from('budgets')
        .insert([
          {
            category_id: parsed.data.category_id,
            amount: parsed.data.amount,
            period: parsed.data.period,
            start_date: parsed.data.start_date,
            end_date: parsed.data.end_date,
            user_id: userId,
          },
        ])
        .select();

      if (error) throw error;
      if (data?.[0]) {
        setBudgets((prev) => [data[0], ...prev]);
      }
      setBudgetForm({ category_id: '', amount: '', period: 'monthly', start_date: '', end_date: '' });
      setIsAddingBudget(false);
      toast.success('Budget added successfully');
      onStatsUpdate();
    } catch {
      toast.error('Failed to add budget');
    }
  };

  const handleEditBudget = (budget: Budget) => {
    setBudgetForm({
      category_id: budget.category_id,
      amount: budget.amount.toString(),
      period: budget.period,
      start_date: budget.start_date,
      end_date: budget.end_date,
    });
    setEditingBudgetId(budget.id);
    setIsEditingBudget(true);
  };

  const handleUpdateBudget = async () => {
    if (!editingBudgetId) return;

    const parsed = budgetSchema.safeParse(budgetForm);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    try {
      const { data, error } = await supabase
        .from('budgets')
        .update({
          category_id: parsed.data.category_id,
          amount: parsed.data.amount,
          period: parsed.data.period,
          start_date: parsed.data.start_date,
          end_date: parsed.data.end_date,
        })
        .eq('id', editingBudgetId)
        .eq('user_id', userId)
        .select();

      if (error) throw error;
      if (data?.[0]) {
        setBudgets((prev) => prev.map((b) => (b.id === editingBudgetId ? data[0] : b)));
      }
      setBudgetForm({ category_id: '', amount: '', period: 'monthly', start_date: '', end_date: '' });
      setIsEditingBudget(false);
      setEditingBudgetId(null);
      toast.success('Budget updated successfully');
      onStatsUpdate();
    } catch {
      toast.error('Failed to update budget');
    }
  };

  const handleDeleteBudget = async (budgetId: string) => {
    try {
      const { error } = await supabase
        .from('budgets')
        .delete()
        .eq('id', budgetId)
        .eq('user_id', userId);

      if (error) throw error;
      setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
      toast.success('Budget deleted successfully');
      onStatsUpdate();
    } catch {
      toast.error('Failed to delete budget');
    }
  };

  const handleAddExpense = async () => {
    const parsed = expenseSchema.safeParse(expenseForm);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    try {
      const encryptedDescription = await encryptField(
        parsed.data.description,
        userId,
        'expenses:description'
      );

      const { data, error } = await supabase
        .from('expenses')
        .insert([
          {
            category_id: parsed.data.category_id,
            amount: parsed.data.amount,
            description: encryptedDescription,
            date: parsed.data.date,
            user_id: userId,
          },
        ])
        .select();

      if (error) throw error;
      if (data?.[0]) {
        const plainRecord: Expense = {
          ...data[0],
          description: parsed.data.description,
        };
        setExpenses((prev) => [plainRecord, ...prev]);
      }
      setExpenseForm({
        category_id: '',
        amount: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
      });
      setIsAddingExpense(false);
      toast.success('Expense encrypted & added');
      onStatsUpdate();
    } catch {
      toast.error('Failed to add expense');
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseId)
        .eq('user_id', userId);

      if (error) throw error;
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      toast.success('Expense deleted successfully');
      onStatsUpdate();
    } catch {
      toast.error('Failed to delete expense');
    }
  };

  const getBudgetProgress = (categoryId: string) => {
    const budget = budgets.find((b) => b.category_id === categoryId);
    if (!budget) return { spent: 0, total: 0, percentage: 0 };

    const spent = expenses
      .filter((e) => e.category_id === categoryId)
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const percentage = budget.amount > 0 ? Math.min(100, (spent / budget.amount) * 100) : 0;
    const rawPercentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;

    return { spent, total: budget.amount, percentage, rawPercentage };
  };

  const getCategoryIcon = (iconName: string) => {
    return iconMap[iconName as keyof typeof iconMap] || DollarSign;
  };

  const safeColor = (color: string | undefined) =>
    color && isValidHexColor(color) ? color : '#4F46E5';

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const totalRemaining = totalBudget - totalSpent;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Currency Selector */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Budget & Expense Manager
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Track student monthly budgets, encrypted expenses, and category balances
          </p>
        </div>
        <CurrencySelector currency={currency} onCurrencyChange={handleCurrencyChange} />
      </div>

      {/* Summary Cards */}
      <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
        <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827]">
          <CardContent className="p-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Budget
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1 truncate">
                  {currencySymbol}
                  {totalBudget.toFixed(2)}
                </p>
              </div>
              <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl flex items-center justify-center">
                <PieChart className="h-5 w-5 sm:h-6 sm:w-6 text-indigo-600 dark:text-indigo-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827]">
          <CardContent className="p-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Spent
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-red-600 dark:text-red-400 mt-1 truncate">
                  {currencySymbol}
                  {totalSpent.toFixed(2)}
                </p>
              </div>
              <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 bg-red-50 dark:bg-red-950/60 rounded-xl flex items-center justify-center">
                <TrendingDown className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827]">
          <CardContent className="p-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Remaining Balance
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 truncate">
                  {currencySymbol}
                  {totalRemaining.toFixed(2)}
                </p>
              </div>
              <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl flex items-center justify-center">
                <TrendingUp className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto p-1 gap-1 rounded-xl bg-muted/60">
          <TabsTrigger value="overview" className="rounded-lg font-medium py-2 text-xs sm:text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="categories" className="rounded-lg font-medium py-2 text-xs sm:text-sm">
            Categories
          </TabsTrigger>
          <TabsTrigger value="budgets" className="rounded-lg font-medium py-2 text-xs sm:text-sm">
            Budgets
          </TabsTrigger>
          <TabsTrigger value="expenses" className="rounded-lg font-medium py-2 text-xs sm:text-sm">
            Expenses
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 sm:space-y-6">
          <div className="grid gap-4">
            {categories.length === 0 ? (
              <Card className="p-8 text-center border-dashed">
                <p className="text-sm text-muted-foreground">
                  No budget categories yet. Switch to Categories to create one.
                </p>
              </Card>
            ) : (
              categories.map((category) => {
                const progress = getBudgetProgress(category.id);
                const IconComponent = getCategoryIcon(category.icon);
                const pctDisplay = progress.rawPercentage ?? progress.percentage;

                return (
                  <Card
                    key={category.id}
                    className="hover:shadow-md transition-all duration-200"
                  >
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                          <div
                            className="h-11 w-11 sm:h-14 sm:w-14 shrink-0 rounded-2xl flex items-center justify-center shadow-sm"
                            style={{ backgroundColor: safeColor(category.color) }}
                          >
                            <IconComponent className="h-5 w-5 sm:h-7 sm:w-7 text-white" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-semibold truncate">
                              {category.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground">
                              {currencySymbol}
                              {progress.spent.toFixed(2)} of {currencySymbol}
                              {progress.total.toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            pctDisplay > 90
                              ? 'destructive'
                              : pctDisplay > 75
                              ? 'default'
                              : 'secondary'
                          }
                          className="text-xs sm:text-sm px-3 py-1 shrink-0"
                        >
                          {pctDisplay.toFixed(0)}%
                        </Badge>
                      </div>
                      <Progress value={progress.percentage} className="h-2.5 sm:h-3 rounded-full" />
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="budgets" className="space-y-4 sm:space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h3 className="text-lg sm:text-xl font-semibold">Budget Plans</h3>
            <Dialog open={isAddingBudget} onOpenChange={setIsAddingBudget}>
              <DialogTrigger asChild>
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 text-xs sm:text-sm">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add Budget
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Budget Plan</DialogTitle>
                  <DialogDescription>Set a budget limit for a category</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="budget-category">Category</Label>
                    <Select
                      value={budgetForm.category_id}
                      onValueChange={(value) => setBudgetForm({ ...budgetForm, category_id: value })}
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="budget-amount">Amount ({currencySymbol})</Label>
                    <Input
                      id="budget-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={budgetForm.amount}
                      onChange={(e) => setBudgetForm({ ...budgetForm, amount: e.target.value })}
                      placeholder="0.00"
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="budget-period">Period</Label>
                    <Select
                      value={budgetForm.period}
                      onValueChange={(value) => setBudgetForm({ ...budgetForm, period: value })}
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="budget-start">Start Date</Label>
                      <Input
                        id="budget-start"
                        type="date"
                        value={budgetForm.start_date}
                        onChange={(e) => setBudgetForm({ ...budgetForm, start_date: e.target.value })}
                        className="h-10 text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <Label htmlFor="budget-end">End Date</Label>
                      <Input
                        id="budget-end"
                        type="date"
                        value={budgetForm.end_date}
                        onChange={(e) => setBudgetForm({ ...budgetForm, end_date: e.target.value })}
                        className="h-10 text-base sm:text-sm"
                      />
                    </div>
                  </div>
                  <Button onClick={handleAddBudget} className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white">
                    Add Budget
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-4">
            {budgets.map((budget) => {
              const category = categories.find((c) => c.id === budget.category_id);
              const progress = getBudgetProgress(budget.category_id);
              const pctDisplay = progress.rawPercentage ?? progress.percentage;

              return (
                <Card key={budget.id} className="hover:shadow-md transition-all duration-200">
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div className="min-w-0">
                        <h4 className="text-base sm:text-lg font-medium truncate">
                          {category?.name || 'Uncategorized'}
                        </h4>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          {currencySymbol}
                          {Number(budget.amount).toFixed(2)} {budget.period}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant={pctDisplay > 90 ? 'destructive' : 'secondary'}>
                          {pctDisplay.toFixed(0)}% used
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditBudget(budget)}
                          aria-label="Edit budget"
                          className="h-8 w-8 p-0"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteBudget(budget.id)}
                          aria-label="Delete budget"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <Progress value={progress.percentage} className="mb-2 h-2" />
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      {currencySymbol}
                      {progress.spent.toFixed(2)} spent of {currencySymbol}
                      {Number(budget.amount).toFixed(2)}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Edit Budget Dialog */}
          <Dialog open={isEditingBudget} onOpenChange={setIsEditingBudget}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Edit Budget Plan</DialogTitle>
                <DialogDescription>Update your budget settings</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="edit-budget-amount">Amount ({currencySymbol})</Label>
                  <Input
                    id="edit-budget-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={budgetForm.amount}
                    onChange={(e) => setBudgetForm({ ...budgetForm, amount: e.target.value })}
                    className="h-10 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-budget-period">Period</Label>
                  <Select
                    value={budgetForm.period}
                    onValueChange={(value) => setBudgetForm({ ...budgetForm, period: value })}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="edit-budget-start">Start Date</Label>
                    <Input
                      id="edit-budget-start"
                      type="date"
                      value={budgetForm.start_date}
                      onChange={(e) => setBudgetForm({ ...budgetForm, start_date: e.target.value })}
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-budget-end">End Date</Label>
                    <Input
                      id="edit-budget-end"
                      type="date"
                      value={budgetForm.end_date}
                      onChange={(e) => setBudgetForm({ ...budgetForm, end_date: e.target.value })}
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleUpdateBudget}
                    className="flex-1 h-10 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Update Budget
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setIsEditingBudget(false)}
                    className="flex-1 h-10"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4 sm:space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h3 className="text-lg sm:text-xl font-semibold">Budget Categories</h3>
            <Dialog open={isAddingCategory} onOpenChange={setIsAddingCategory}>
              <DialogTrigger asChild>
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 text-xs sm:text-sm">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add Category
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Budget Category</DialogTitle>
                  <DialogDescription>
                    Create a new category to organize your budget
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="category-name">Name</Label>
                    <Input
                      id="category-name"
                      value={categoryForm.name}
                      onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                      placeholder="e.g., Food, Transportation"
                      maxLength={60}
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category-icon">Icon</Label>
                    <Select
                      value={categoryForm.icon}
                      onValueChange={(value) => setCategoryForm({ ...categoryForm, icon: value })}
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DollarSign">Money</SelectItem>
                        <SelectItem value="IndianRupee">Rupee</SelectItem>
                        <SelectItem value="ShoppingCart">Shopping</SelectItem>
                        <SelectItem value="Home">Home</SelectItem>
                        <SelectItem value="Car">Transportation</SelectItem>
                        <SelectItem value="Utensils">Food</SelectItem>
                        <SelectItem value="Gamepad2">Entertainment</SelectItem>
                        <SelectItem value="GraduationCap">Education</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="category-color">Color</Label>
                    <Input
                      id="category-color"
                      type="color"
                      value={categoryForm.color}
                      onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                      className="h-10"
                    />
                  </div>
                  <Button
                    onClick={handleAddCategory}
                    className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Add Category
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-3 sm:gap-4">
            {categories.map((category) => {
              const IconComponent = getCategoryIcon(category.icon);
              return (
                <Card key={category.id} className="hover:shadow-md transition-all duration-200">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: safeColor(category.color) }}
                      >
                        <IconComponent className="h-5 w-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-medium truncate">{category.name}</h4>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Created{' '}
                          {category.created_at
                            ? new Date(category.created_at).toLocaleDateString()
                            : 'Recently'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="expenses" className="space-y-4 sm:space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h3 className="text-lg sm:text-xl font-semibold">Recent Expenses</h3>
            <Dialog open={isAddingExpense} onOpenChange={setIsAddingExpense}>
              <DialogTrigger asChild>
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 text-xs sm:text-sm">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add Expense
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Expense</DialogTitle>
                  <DialogDescription>Record a new encrypted expense</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="expense-category">Category</Label>
                    <Select
                      value={expenseForm.category_id}
                      onValueChange={(value) =>
                        setExpenseForm({ ...expenseForm, category_id: value })
                      }
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="expense-amount">Amount ({currencySymbol})</Label>
                    <Input
                      id="expense-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      placeholder="0.00"
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="expense-description">Description</Label>
                    <Input
                      id="expense-description"
                      value={expenseForm.description}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, description: e.target.value })
                      }
                      placeholder="What did you spend on?"
                      maxLength={300}
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="expense-date">Date</Label>
                    <Input
                      id="expense-date"
                      type="date"
                      value={expenseForm.date}
                      onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                      className="h-10 text-base sm:text-sm"
                    />
                  </div>
                  <Button
                    onClick={handleAddExpense}
                    className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Add Expense
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="space-y-3">
            {expenses.map((expense) => {
              const category = categories.find((c) => c.id === expense.category_id);
              const IconComponent = getCategoryIcon(category?.icon || 'DollarSign');

              return (
                <Card key={expense.id} className="hover:shadow-md transition-all duration-200">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: safeColor(category?.color) }}
                      >
                        <IconComponent className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-medium text-sm sm:text-base truncate">
                          {expense.description}
                        </h4>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">
                          {category?.name || 'General'} •{' '}
                          {new Date(expense.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <p className="font-semibold text-sm sm:text-base text-red-600">
                        -{currencySymbol}
                        {Number(expense.amount).toFixed(2)}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteExpense(expense.id)}
                        aria-label="Delete expense"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default BudgetManager;
