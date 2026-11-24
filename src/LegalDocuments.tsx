import React from 'react';
import { ShieldCheck, FileText, X } from 'lucide-react';

export type LegalDocType = 'terms' | 'privacy';

interface LegalDocumentContentProps {
  docType: LegalDocType;
}

export const LegalDocumentContent: React.FC<LegalDocumentContentProps> = ({ docType }) => {
  if (docType === 'terms') {
    return (
      <div className="space-y-4 text-xs text-[#586c85] dark:text-[#9b9a97] leading-relaxed">
        <div className="pb-3 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
          <h4 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2563eb]" />
            <span>TombFinder Terms &amp; Conditions</span>
          </h4>
          <p className="text-[11px] text-[#787774] dark:text-[#8b9bb4] mt-0.5">
            Effective Date: November 2026 · Cemetery Registry &amp; Field Operations System
          </p>
        </div>

        <section className="space-y-1">
          <h5 className="font-semibold text-[#132030] dark:text-white">1. Authorized System Use</h5>
          <p>
            TombFinder is provided for authorized cemetery administrators, municipal staff, and field personnel to record, verify, map, and manage deceased burial records and cemetery plot assignments. Access to administrative and mobile field features is governed by role permissions assigned by a Super Admin.
          </p>
        </section>

        <section className="space-y-1">
          <h5 className="font-semibold text-[#132030] dark:text-white">2. Record Accuracy &amp; Verification</h5>
          <p>
            Optical Character Recognition (OCR) scans from tombstone photographs are assistive tools. Staff members are responsible for reviewing and verifying extracted names, birth/death dates, epitaphs, and GPS plot coordinates before publishing entries to the Deceased Master Directory.
          </p>
        </section>

        <section className="space-y-1">
          <h5 className="font-semibold text-[#132030] dark:text-white">3. Account Responsibility</h5>
          <p>
            Users must safeguard their login credentials and only operate the web portal or mobile APK on authorized devices. All record creations, edits, deletions, and imports are recorded in the system audit log for accountability.
          </p>
        </section>

        <section className="space-y-1">
          <h5 className="font-semibold text-[#132030] dark:text-white">4. Mapping &amp; Street View Services</h5>
          <p>
            Geospatial mapping and street-level imagery rely on OpenStreetMap, KartaView, Wikimedia Commons, and Mapillary data. Boundary polygons and plot pins are intended for cemetery navigation and administrative reference, not legal land-title surveying.
          </p>
        </section>

        <section className="space-y-1">
          <h5 className="font-semibold text-[#132030] dark:text-white">5. System Availability &amp; Backups</h5>
          <p>
            While TombFinder maintains automated local database snapshots and offline mobile queues, cemetery operators remain responsible for storing off-site backups and environment credentials in accordance with their organization&apos;s recovery policy.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs text-[#586c85] dark:text-[#9b9a97] leading-relaxed">
      <div className="pb-3 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
        <h4 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2563eb]" />
          <span>TombFinder Privacy Policy</span>
        </h4>
        <p className="text-[11px] text-[#787774] dark:text-[#8b9bb4] mt-0.5">
          Effective Date: November 2026 · Data Governance &amp; Local Storage Notice
        </p>
      </div>

      <section className="space-y-1">
        <h5 className="font-semibold text-[#132030] dark:text-white">1. Data We Collect &amp; Process</h5>
        <p>
          TombFinder stores staff account details (name, username, role, and access permissions), memorial registry entries (deceased name, birth/death dates, epitaph, and cemetery plot), uploaded tombstone images, GPS coordinates captured during field scans, and system audit logs.
        </p>
      </section>

      <section className="space-y-1">
        <h5 className="font-semibold text-[#132030] dark:text-white">2. Purpose of Processing</h5>
        <p>
          Collected information is used solely to maintain accurate public cemetery directories, assist visitors in locating memorial plots, synchronize field OCR captures with the central registry, and enforce role-based access control.
        </p>
      </section>

      <section className="space-y-1">
        <h5 className="font-semibold text-[#132030] dark:text-white">3. Local Storage &amp; Third-Party Services</h5>
        <p>
          Registry records, images, and automated backups are stored on your configured TombFinder server (MySQL and local SQLite fallback). When Online OCR or 360° Street View is used, only the submitted image or query coordinates are sent to the configured OCR engine or map/imagery provider.
        </p>
      </section>

      <section className="space-y-1">
        <h5 className="font-semibold text-[#132030] dark:text-white">4. Camera, Location &amp; Device Permissions</h5>
        <p>
          The mobile app requests Camera access to photograph tombstones for OCR extraction and Location (GPS) access to plot grave coordinates and show your position on the cemetery map. Offline scans remain cached locally on the device until synced.
        </p>
      </section>

      <section className="space-y-1">
        <h5 className="font-semibold text-[#132030] dark:text-white">5. Access, Correction &amp; Deletion</h5>
        <p>
          Authorized administrators may review, update, export, or remove memorial records and staff accounts at any time through the web portal. All modifications are logged for transparency.
        </p>
      </section>
    </div>
  );
};

interface LegalModalProps {
  isOpen: boolean;
  activeDoc: LegalDocType;
  onChangeDoc: (doc: LegalDocType) => void;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  activeDoc,
  onChangeDoc,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-[#191919] border border-[#e8e7e4] dark:border-[#2f2f2f] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#e8e7e4] dark:border-[#2f2f2f] bg-[#f7f7f5] dark:bg-[#202020] flex items-center justify-between gap-3">
          <div className="p-1 rounded-xl bg-[#e8e7e4]/70 dark:bg-[#2a2a2a] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onChangeDoc('terms')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeDoc === 'terms'
                  ? 'bg-white dark:bg-[#38383e] text-[#2563eb] dark:text-[#60a5fa] shadow-xs'
                  : 'text-[#586c85] dark:text-[#9b9a97] hover:text-[#132030] dark:hover:text-white'
              }`}
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onChangeDoc('privacy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeDoc === 'privacy'
                  ? 'bg-white dark:bg-[#38383e] text-[#2563eb] dark:text-[#60a5fa] shadow-xs'
                  : 'text-[#586c85] dark:text-[#9b9a97] hover:text-[#132030] dark:hover:text-white'
              }`}
            >
              Privacy Policy
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787774] hover:bg-[#efefed] dark:hover:bg-[#2c2c2c] hover:text-[#37352f] dark:hover:text-white cursor-pointer"
            aria-label="Close legal document"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll flex-1">
          <LegalDocumentContent docType={activeDoc} />
        </div>

        <div className="px-5 py-3 border-t border-[#e8e7e4] dark:border-[#2f2f2f] bg-[#f7f7f5] dark:bg-[#202020] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
