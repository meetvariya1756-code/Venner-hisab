import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Paperclip,
  Save,
  Trash2,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  ClipboardPaste,
  Eye,
  Plus,
} from 'lucide-react';
import { api } from '../../api/client';
import type {
  DailyBalanceCategory,
  DailyEntry,
  DailyEntryAccountSummary,
  DailyEntryType,
} from '../../types';

interface DailyEntryViewProps {
  onBack: () => void;
  initialAccountId?: number | null;
}

interface PendingAttachment {
  id: string;
  file: File;
  previewUrl?: string;
}

interface EntryColumnDraft {
  amount: string;
  note: string;
  balanceCategory: DailyBalanceCategory;
  attachments: PendingAttachment[];
}

const ENTRY_COLUMNS: {
  type: DailyEntryType;
  label: string;
  subtitle: string;
  defaultCategory: DailyBalanceCategory;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  badgeClass: string;
}[] = [
  {
    type: 'DISPATCH',
    label: 'Dispatch',
    subtitle: 'Goods sent / billed',
    defaultCategory: "YOU'LL GET",
    accentBg: 'bg-emerald-50/70',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-700',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  {
    type: 'RETURN',
    label: 'Return',
    subtitle: 'Goods returned',
    defaultCategory: "YOU'LL GIVE",
    accentBg: 'bg-amber-50/70',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-700',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  {
    type: 'PAYMENT',
    label: 'Payment',
    subtitle: 'Cash / UPI / Bank',
    defaultCategory: "YOU'LL GIVE",
    accentBg: 'bg-indigo-50/70',
    accentBorder: 'border-indigo-200',
    accentText: 'text-indigo-700',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
  },
];

const createEmptyDrafts = (): Record<DailyEntryType, EntryColumnDraft> => ({
  DISPATCH: { amount: '', note: '', balanceCategory: "YOU'LL GET", attachments: [] },
  RETURN: { amount: '', note: '', balanceCategory: "YOU'LL GIVE", attachments: [] },
  PAYMENT: { amount: '', note: '', balanceCategory: "YOU'LL GIVE", attachments: [] },
});

export function DailyEntryView({ onBack, initialAccountId }: DailyEntryViewProps) {
  const todayStr = new Date().toLocaleDateString('en-CA');

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [accounts, setAccounts] = useState<DailyEntryAccountSummary[]>([]);
  const [platformFilter, setPlatformFilter] = useState<'Meesho' | 'Flipkart'>('Meesho');
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(initialAccountId || null);
  const [loadingAccounts, setLoadingAccounts] = useState<boolean>(true);

  // Add New Account Modal state
  const [isAddAccountOpen, setIsAddAccountOpen] = useState<boolean>(false);
  const [newAccPlatform, setNewAccPlatform] = useState<'Meesho' | 'Flipkart'>('Meesho');
  const [newAccName, setNewAccName] = useState<string>('');
  const [newAccHolder, setNewAccHolder] = useState<string>('');
  const [creatingAccount, setCreatingAccount] = useState<boolean>(false);

  const [drafts, setDrafts] = useState<Record<DailyEntryType, EntryColumnDraft>>(createEmptyDrafts);
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // View Saved Entries state
  const [savedEntries, setSavedEntries] = useState<DailyEntry[]>([]);
  const [loadingSaved, setLoadingSaved] = useState<boolean>(false);
  const [showSavedPanel, setShowSavedPanel] = useState<boolean>(true);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Report Download Modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [reportFilterType, setReportFilterType] = useState<'account' | 'all' | 'date' | 'month' | 'year'>('all');
  const [reportAccountId, setReportAccountId] = useState<number | ''>('');
  const [reportDate, setReportDate] = useState<string>(todayStr);
  const [reportMonth, setReportMonth] = useState<string>(todayStr.slice(0, 7));
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());
  const [reportFormat, setReportFormat] = useState<'pdf' | 'csv'>('pdf');
  const [downloadingReport, setDownloadingReport] = useState<boolean>(false);

  const fileInputRefs = useRef<Record<DailyEntryType, HTMLInputElement | null>>({
    DISPATCH: null,
    RETURN: null,
    PAYMENT: null,
  });

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAccounts = async (dateForSummary = selectedDate) => {
    setLoadingAccounts(true);
    try {
      const data = await api.getDailyEntryAccounts(dateForSummary);
      setAccounts(data);
      if (data.length > 0 && !selectedAccountId) {
        const defaultPlatformAcc = data.find(
          (a) => a.platform.toLowerCase() === platformFilter.toLowerCase()
        );
        if (defaultPlatformAcc) {
          setSelectedAccountId(defaultPlatformAcc.id);
          setReportAccountId(defaultPlatformAcc.id);
        }
      }
    } catch (err: any) {
      showToast('error', err.message || 'Failed to load accounts');
    } finally {
      setLoadingAccounts(false);
    }
  };

  const filteredAccounts = accounts.filter(
    (acc) => acc.platform.toLowerCase() === platformFilter.toLowerCase()
  );

  const handleSelectPlatform = (plat: 'Meesho' | 'Flipkart') => {
    setPlatformFilter(plat);
    const matching = accounts.filter(
      (acc) => acc.platform.toLowerCase() === plat.toLowerCase()
    );
    setSelectedAccountId(matching.length > 0 ? matching[0].id : null);
  };

  const handleOpenAddAccount = () => {
    setNewAccPlatform(platformFilter);
    setNewAccName('');
    setNewAccHolder('');
    setIsAddAccountOpen(true);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) {
      showToast('error', 'Please enter an account / store name');
      return;
    }
    setCreatingAccount(true);
    try {
      const created = await api.createDailyEntryAccount({
        platform: newAccPlatform,
        name: newAccName.trim(),
        account_holder: newAccHolder.trim() || undefined,
      });
      setIsAddAccountOpen(false);
      setPlatformFilter(newAccPlatform);
      await loadAccounts(selectedDate);
      setSelectedAccountId(created.id);
      showToast('success', `Account "${created.name}" added under ${created.platform}`);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to add account');
    } finally {
      setCreatingAccount(false);
    }
  };

  const loadSavedEntries = async (dateVal = selectedDate, accountVal: number | null = selectedAccountId) => {
    setLoadingSaved(true);
    try {
      const data = await api.getDailyEntries({
        entryDate: dateVal || undefined,
        accountId: accountVal || undefined,
      });
      setSavedEntries(data);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to load saved daily entries');
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    loadAccounts(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (selectedAccountId) {
      setReportAccountId(selectedAccountId);
    }
    loadSavedEntries(selectedDate, selectedAccountId);
  }, [selectedAccountId, selectedDate]);

  // Cleanup object URLs when drafts reset
  const clearDrafts = () => {
    Object.values(drafts).forEach((col) => {
      col.attachments.forEach((att) => {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      });
    });
    setDrafts(createEmptyDrafts());
  };

  const addFilesToColumn = (type: DailyEntryType, fileList: File[]) => {
    if (!fileList.length) return;
    const mapped: PendingAttachment[] = fileList.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }));
    setDrafts((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        attachments: [...prev[type].attachments, ...mapped],
      },
    }));
  };

  const handlePaste = (type: DailyEntryType, e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const pastedFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          const ext = file.type.split('/')[1] || 'png';
          const namedFile = new File(
            [file],
            `screenshot_${type.toLowerCase()}_${Date.now()}.${ext}`,
            { type: file.type || 'image/png' }
          );
          pastedFiles.push(namedFile);
        }
      }
    }

    if (pastedFiles.length > 0) {
      e.preventDefault();
      addFilesToColumn(type, pastedFiles);
      showToast('success', `Pasted ${pastedFiles.length} screenshot(s) to ${type}`);
    }
  };

  const removePendingAttachment = (type: DailyEntryType, attId: string) => {
    setDrafts((prev) => {
      const target = prev[type].attachments.find((a) => a.id === attId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return {
        ...prev,
        [type]: {
          ...prev[type],
          attachments: prev[type].attachments.filter((a) => a.id !== attId),
        },
      };
    });
  };

  const handleSaveAll = async () => {
    if (!selectedAccountId) {
      showToast('error', 'Please select an account first');
      return;
    }

    const entriesToSave = ENTRY_COLUMNS.filter((col) => {
      const d = drafts[col.type];
      const amt = parseFloat(d.amount);
      return (!isNaN(amt) && amt > 0) || d.note.trim().length > 0 || d.attachments.length > 0;
    });

    if (entriesToSave.length === 0) {
      showToast('error', 'Enter an amount, note, or attachment in Dispatch, Return, or Payment before saving.');
      return;
    }

    setSaving(true);
    try {
      for (const col of entriesToSave) {
        const d = drafts[col.type];
        const amt = parseFloat(d.amount) || 0;
        const formData = new FormData();
        formData.append('account_id', selectedAccountId.toString());
        formData.append('entry_date', selectedDate);
        formData.append('entry_type', col.type);
        formData.append('balance_category', d.balanceCategory);
        formData.append('amount', amt.toString());
        if (d.note.trim()) formData.append('note', d.note.trim());
        d.attachments.forEach((att) => {
          formData.append('files', att.file);
        });
        await api.createDailyEntry(formData);
      }

      clearDrafts();
      await loadAccounts(selectedDate);
      await loadSavedEntries(selectedDate, selectedAccountId);
      setShowSavedPanel(true);
      showToast('success', `Saved ${entriesToSave.length} daily ${entriesToSave.length === 1 ? 'entry' : 'entries'}!`);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save daily entry');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSavedEntry = async (entryId: number) => {
    if (!confirm('Delete this saved daily entry and its attachments?')) return;
    try {
      await api.deleteDailyEntry(entryId);
      await loadAccounts(selectedDate);
      await loadSavedEntries(selectedDate, selectedAccountId);
      showToast('success', 'Daily entry deleted');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to delete entry');
    }
  };

  const handleDownloadReport = async () => {
    if (reportFilterType === 'account' && !reportAccountId) {
      showToast('error', 'Please select an account for Account-wise download');
      return;
    }
    setDownloadingReport(true);
    try {
      await api.downloadDailyEntryReport({
        filterType: reportFilterType,
        accountId: reportAccountId ? Number(reportAccountId) : undefined,
        entryDate: reportDate,
        month: reportMonth,
        year: reportYear,
        format: reportFormat,
      });
      setIsReportModalOpen(false);
      showToast('success', 'Report downloaded');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to download report');
    } finally {
      setDownloadingReport(false);
    }
  };

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || null;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header Bar (Select Date + Back + Download Report) */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">Daily Entry</h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                Independent of Matching
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Record Dispatch, Return &amp; Payment with pasted screenshots &amp; notes
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 ml-0 sm:ml-4">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <label className="text-xs font-bold text-slate-600">Select Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setShowSavedPanel((prev) => !prev);
              if (!showSavedPanel) loadSavedEntries(selectedDate, selectedAccountId);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>{showSavedPanel ? 'Hide Saved Entries' : 'View Saved Entries'}</span>
          </button>

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Report</span>
          </button>
        </div>
      </div>

      {/* Main Split Interface: Left Accounts (No Scrolling) + Right Selected Account */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Platform-Filtered Account Names Visible Together Without Scrolling */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Accounts</h3>
              <p className="text-[11px] text-slate-500">
                {filteredAccounts.length} {platformFilter} {filteredAccounts.length === 1 ? 'account' : 'accounts'}
              </p>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {selectedDate}
            </span>
          </div>

          {/* Platform Filter: Meesho | Flipkart | Add New */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => handleSelectPlatform('Meesho')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                platformFilter === 'Meesho'
                  ? 'bg-white text-indigo-600 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Meesho
            </button>
            <button
              type="button"
              onClick={() => handleSelectPlatform('Flipkart')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                platformFilter === 'Flipkart'
                  ? 'bg-white text-indigo-600 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flipkart
            </button>
            <button
              type="button"
              onClick={handleOpenAddAccount}
              className="py-1.5 px-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New</span>
            </button>
          </div>

          {loadingAccounts ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading accounts...</div>
          ) : filteredAccounts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No {platformFilter} accounts found. Click <strong>+ Add New</strong> to create one.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {filteredAccounts.map((acc) => {
                const isSelected = acc.id === selectedAccountId;
                const isGet = acc.status === "YOU'LL GET";
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold truncate">{acc.name}</span>
                      {acc.date_entries_count > 0 && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
                          }`}
                        >
                          {acc.date_entries_count}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px]">
                      <span className={isSelected ? 'text-indigo-100' : 'text-slate-500'}>
                        {isGet ? "You'll Get" : "You'll Give"}
                      </span>
                      <span
                        className={`font-bold ${
                          isSelected
                            ? 'text-white'
                            : isGet
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        ₹{Math.abs(acc.net_balance).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Selected Account Details & 3 Entry Columns (Dispatch, Return, Payment) */}
        <div className="lg:col-span-8 bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-5">
          {!selectedAccount ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Select an account from the left panel to add a Daily Entry.
            </div>
          ) : (
            <>
              {/* Selected Account Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Selected Account
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-900">{selectedAccount.name}</h3>
                  <p className="text-xs text-slate-500">
                    {selectedAccount.platform}
                    {selectedAccount.account_holder ? ` • ${selectedAccount.account_holder}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">You'll Get</div>
                    <div className="text-sm font-extrabold text-emerald-700">
                      ₹{selectedAccount.total_you_will_get.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-right">
                    <div className="text-[10px] font-bold text-rose-700 uppercase">You'll Give</div>
                    <div className="text-sm font-extrabold text-rose-700">
                      ₹{selectedAccount.total_you_will_give.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Three Separated Columns: Dispatch | Return | Payment */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ENTRY_COLUMNS.map((col) => {
                  const draft = drafts[col.type];
                  return (
                    <div
                      key={col.type}
                      className={`rounded-2xl border ${col.accentBorder} ${col.accentBg} p-4 flex flex-col justify-between space-y-3.5`}
                    >
                      <div className="space-y-3.5">
                        {/* Column Header + Category Toggle */}
                        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200/70">
                          <div>
                            <h4 className={`text-base font-extrabold ${col.accentText}`}>{col.label}</h4>
                            <p className="text-[11px] text-slate-500">{col.subtitle}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDrafts((prev) => ({
                                ...prev,
                                [col.type]: {
                                  ...prev[col.type],
                                  balanceCategory:
                                    prev[col.type].balanceCategory === "YOU'LL GET"
                                      ? "YOU'LL GIVE"
                                      : "YOU'LL GET",
                                },
                              }))
                            }
                            title="Click to switch You'll Get / You'll Give"
                            className={`text-[10px] font-extrabold px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
                              draft.balanceCategory === "YOU'LL GET"
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                : 'bg-rose-100 text-rose-700 border-rose-200'
                            }`}
                          >
                            {draft.balanceCategory}
                          </button>
                        </div>

                        {/* Enter Amount */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Enter Amount (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={draft.amount}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [col.type]: { ...prev[col.type], amount: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>

                        {/* Attached File + Ctrl+V Paste Area */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Attached File
                          </label>
                          <div
                            tabIndex={0}
                            onPaste={(e) => handlePaste(col.type, e)}
                            className="bg-white border-2 border-dashed border-slate-300 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none rounded-xl p-3 text-center transition-colors"
                          >
                            <div className="flex flex-col items-center gap-1.5">
                              <ClipboardPaste className="w-5 h-5 text-indigo-500" />
                              <p className="text-[11px] font-semibold text-slate-600">
                                Click here &amp; press <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-[10px]">Ctrl + V</kbd> to paste screenshot
                              </p>
                              <button
                                type="button"
                                onClick={() => fileInputRefs.current[col.type]?.click()}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Or Browse Files</span>
                              </button>
                            </div>
                            <input
                              ref={(el) => {
                                fileInputRefs.current[col.type] = el;
                              }}
                              type="file"
                              multiple
                              accept="image/*,.pdf,.xlsx,.xls,.csv,.doc,.docx"
                              className="hidden"
                              onChange={(e) => {
                                if (e.target.files) {
                                  addFilesToColumn(col.type, Array.from(e.target.files));
                                  e.target.value = '';
                                }
                              }}
                            />
                          </div>

                          {/* Pending Attachments Preview */}
                          {draft.attachments.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {draft.attachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg p-1.5"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {att.previewUrl ? (
                                      <img
                                        src={att.previewUrl}
                                        alt={att.file.name}
                                        className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                                      />
                                    ) : (
                                      <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                                    )}
                                    <span className="text-[11px] font-medium text-slate-700 truncate">
                                      {att.file.name}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removePendingAttachment(col.type, att.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Note */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Note</label>
                          <textarea
                            rows={3}
                            placeholder={`Add ${col.label.toLowerCase()} note...`}
                            value={draft.note}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [col.type]: { ...prev[col.type], note: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Save Button at Bottom-Right */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <p className="text-[11px] text-slate-500">
                  Saved entries are stored independently and will never auto-match with bank transactions.
                </p>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-sm font-bold shadow-sm transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* View Saved Daily Entries Section (Filtered automatically by Select Date & Selected Account above) */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">View Saved Daily Entries</h3>
            <p className="text-xs text-slate-500">
              Showing saved entries for <span className="font-bold text-slate-700">{selectedDate}</span>
              {selectedAccount ? (
                <>
                  {' '}• <span className="font-bold text-indigo-600">{selectedAccount.name}</span>
                </>
              ) : null}
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
            {savedEntries.length} {savedEntries.length === 1 ? 'Entry' : 'Entries'}
          </span>
        </div>

        {showSavedPanel && (
          <div className="pt-2 border-t border-slate-100">
            {loadingSaved ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading saved daily entries...</div>
            ) : savedEntries.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No daily entries found for {selectedDate}{selectedAccount ? ` (${selectedAccount.name})` : ''}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedEntries.map((entry) => {
                  const isGet = entry.balance_category === "YOU'LL GET";
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900">
                            {entry.account_name || `Account #${entry.account_id}`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              {entry.entry_type}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                isGet ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {entry.balance_category}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between">
                          <span className={`text-xl font-extrabold ${isGet ? 'text-emerald-700' : 'text-rose-700'}`}>
                            ₹{entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">{entry.entry_date}</span>
                        </div>

                        {entry.note && (
                          <div className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700 whitespace-pre-wrap">
                            {entry.note}
                          </div>
                        )}

                        {entry.attachments && entry.attachments.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-bold text-slate-500">
                              Attachments ({entry.attachments.length})
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {entry.attachments.map((att) => {
                                const isImg = att.content_type.startsWith('image/');
                                return isImg ? (
                                  <button
                                    key={att.id}
                                    type="button"
                                    onClick={() => setPreviewImageUrl(att.file_url)}
                                    className="group relative rounded-lg overflow-hidden border border-slate-200 bg-white cursor-pointer"
                                    title={att.filename}
                                  >
                                    <img
                                      src={att.file_url}
                                      alt={att.filename}
                                      className="w-16 h-16 object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                      <Eye className="w-4 h-4 text-white" />
                                    </div>
                                  </button>
                                ) : (
                                  <a
                                    key={att.id}
                                    href={att.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span className="max-w-[120px] truncate">{att.filename}</span>
                                  </a>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[10px] text-slate-400">
                        <span>Saved {new Date(entry.created_at).toLocaleString('en-IN')}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedEntry(entry.id)}
                          className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Preview Lightbox */}
      {previewImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute -top-3 -right-3 p-2 bg-white rounded-full shadow-lg text-slate-700 hover:text-rose-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImageUrl}
              alt="Attachment Preview"
              className="max-h-[85vh] rounded-xl shadow-2xl border border-white/20"
            />
          </div>
        </div>
      )}

      {/* Download Report Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-extrabold text-slate-900">Download Daily Entry Report</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Report Filter</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'account', label: 'Account-wise' },
                    { id: 'all', label: 'All Accounts' },
                    { id: 'date', label: 'Date-wise' },
                    { id: 'month', label: 'Month-wise' },
                    { id: 'year', label: 'Year-wise' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReportFilterType(opt.id as any)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border text-left cursor-pointer transition-colors ${
                        reportFilterType === opt.id
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {reportFilterType === 'account' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Account</label>
                  <select
                    value={reportAccountId}
                    onChange={(e) => setReportAccountId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="">-- Choose Account --</option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {reportFilterType === 'date' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Date</label>
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  />
                </div>
              )}

              {reportFilterType === 'month' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Month</label>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  />
                </div>
              )}

              {reportFilterType === 'year' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Year</label>
                  <input
                    type="number"
                    min="2020"
                    max="2099"
                    value={reportYear}
                    onChange={(e) => setReportYear(Number(e.target.value) || new Date().getFullYear())}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Format</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setReportFormat('pdf')}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      reportFormat === 'pdf'
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportFormat('csv')}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      reportFormat === 'csv'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    CSV / Excel
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={downloadingReport}
                className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingReport ? 'Downloading...' : 'Download'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Account Modal */}
      {isAddAccountOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAccount}
            className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">Add New Account</h3>
              <button
                type="button"
                onClick={() => setIsAddAccountOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Platform *</label>
                <select
                  required
                  value={newAccPlatform}
                  onChange={(e) => setNewAccPlatform(e.target.value as 'Meesho' | 'Flipkart')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                >
                  <option value="Meesho">Meesho</option>
                  <option value="Flipkart">Flipkart</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account / Store Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VENNER ENTERPRISE"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Holder</label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={newAccHolder}
                  onChange={(e) => setNewAccHolder(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAddAccountOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingAccount}
                className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{creatingAccount ? 'Adding...' : 'Add Account'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
