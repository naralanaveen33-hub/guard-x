import React, { useState } from 'react';
import {
  History,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  Inbox,
} from 'lucide-react';
import { EmailLogEntry } from '../../types';

interface EmailHistoryTableProps {
  logs: EmailLogEntry[];
  onRefresh?: () => void;
}

export const EmailHistoryTable: React.FC<EmailHistoryTableProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SENT' | 'FAILED' | 'PENDING'>('ALL');

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.report_type.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'ALL' ? true : log.status.toUpperCase() === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="bg-white dark:bg-[#161616] rounded-2xl border border-[#E5E5E5] dark:border-[#262626] p-5 space-y-4 shadow-sm">
      {/* Table Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#FF8A00]" />
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#111111] dark:text-white">
              Dispatched Report History
            </h3>
            <p className="text-[11px] text-[#666666] dark:text-[#888888]">
              Audit trail of security report transmissions
            </p>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Search Box */}
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#888888]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search reports or email..."
              className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#111111] dark:text-white placeholder:text-[#888888] focus:outline-none focus:border-[#FF8A00] transition-colors"
            />
          </div>

          {/* Status Filter Dropdown */}
          <div className="flex items-center bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-2 py-1">
            <Filter className="w-3 h-3 text-[#888888] mr-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-transparent text-xs text-[#111111] dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Status</option>
              <option value="SENT">Sent</option>
              <option value="FAILED">Failed</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#EAEAEA] dark:border-[#262626] text-[10px] font-bold uppercase tracking-wider text-[#888888]">
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Report Subject</th>
              <th className="py-2.5 px-3">Recipient</th>
              <th className="py-2.5 px-3">Report Type</th>
              <th className="py-2.5 px-3">Sent Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA] dark:divide-[#242424]">
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => {
                const isSent = log.status.toUpperCase() === 'SENT';
                const isFailed = log.status.toUpperCase() === 'FAILED';
                return (
                  <tr
                    key={log.id}
                    className="hover:bg-[#FAFAFA] dark:hover:bg-[#1C1C1C] transition-colors"
                  >
                    <td className="py-3 px-3 whitespace-nowrap">
                      {isSent ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                          <CheckCircle className="w-3 h-3" />
                          <span>SENT</span>
                        </span>
                      ) : isFailed ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40">
                          <XCircle className="w-3 h-3" />
                          <span>FAILED</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40">
                          <Clock className="w-3 h-3" />
                          <span>PENDING</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-bold text-[#111111] dark:text-white max-w-xs truncate">
                        {log.subject}
                      </div>
                      {log.delivery_info && (
                        <div className="text-[10px] text-[#888888] font-mono truncate max-w-xs">
                          {log.delivery_info}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-[#444444] dark:text-[#AAAAAA]">
                      {log.recipient}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F0F0F0] dark:bg-[#252525] text-[#333333] dark:text-[#CCCCCC]">
                        {log.report_type}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-[#666666] dark:text-[#888888] font-mono text-[11px]">
                      {log.sent_at
                        ? new Date(log.sent_at).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Unknown'}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#888888]">
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <Inbox className="w-6 h-6 stroke-[1.5]" />
                    <span className="text-xs font-semibold">No report records found</span>
                    <span className="text-[11px] text-[#AAAAAA]">
                      {searchTerm
                        ? 'Try clearing the search query or status filter.'
                        : 'Dispatched security reports will appear here.'}
                    </span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
