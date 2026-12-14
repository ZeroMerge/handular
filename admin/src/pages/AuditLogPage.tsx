import React from 'react';
import type { AuditLogItem } from '../types';

interface AuditLogPageProps {
  auditLogs: AuditLogItem[];
}

export const AuditLogPage: React.FC<AuditLogPageProps> = ({ auditLogs }) => (
  <div key="audit" className="bg-white rounded-[10px] p-6 space-y-5 animate-chat-morph">
    <div className="flex items-center justify-between">
      <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Audit Log</h2>
    </div>

    <div className="space-y-2">
      {auditLogs.map((log) => (
        <div
          key={log.id}
          className="p-3.5 rounded-[6px] bg-[#eceae2] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all text-xs"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-medium ${
                  log.action.includes('APPROVED')
                    ? 'bg-emerald-100 text-emerald-800'
                    : log.action.includes('DECLINED')
                    ? 'bg-red-100 text-red-800'
                    : 'bg-black/10 text-[#10393b]'
                }`}
              >
                {log.action}
              </span>
              <span className="text-[#333333] font-normal">{log.details}</span>
            </div>
            <div className="text-[11px] text-[#777777] font-mono">Actor: {log.actor}</div>
          </div>

          <div className="text-[11px] text-[#888888] font-mono shrink-0">
            {new Date(log.timestamp).toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  </div>
);
