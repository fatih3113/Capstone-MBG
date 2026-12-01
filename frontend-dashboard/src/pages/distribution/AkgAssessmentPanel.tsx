import React from 'react';
import type { MenuAssessmentResult } from '@/types/api.types';
import { AlertTriangle, CheckCircle, Info, Sparkles } from 'lucide-react';

interface AkgAssessmentPanelProps {
  assessment: MenuAssessmentResult | null;
  loading: boolean;
  error?: string | null;
}

export const AkgAssessmentPanel: React.FC<AkgAssessmentPanelProps> = ({
  assessment,
  loading,
  error,
}) => {
  if (loading) {
    return (
      <div style={{ padding: 16, marginTop: 16, textAlign: 'center', color: '#64748b', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, flexShrink: 0, minHeight: 'fit-content' }}>
        <div className="spinner" style={{ margin: '0 auto 8px' }} />
        <span>Menghitung kandungan gizi & evaluasi aturan AKG...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 14, marginTop: 16, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, flexShrink: 0, minHeight: 'fit-content' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#dc2626' }}>
          <AlertTriangle size={16} />
          <span style={{ fontSize: 13, fontWeight: 500 }}>{error}</span>
        </div>
      </div>
    );
  }

  if (!assessment) {
    return null;
  }

  const { totalGizi, targetPerMakan, statusKriteria, jumlahKriteriaTerpenuhi, warnings, hasilMl, disclaimer } = assessment;

  const renderBadge = (status: string, labelText?: string) => {
    switch (status) {
      case 'dalam_rentang':
      case 'terpenuhi':
        return <span className="badge badge--green">{labelText || 'Sesuai Target'}</span>;
      case 'di_bawah':
        return <span className="badge badge--yellow">{labelText || 'Di Bawah Target'}</span>;
      case 'di_atas':
        return <span className="badge badge--red">{labelText || 'Di Atas Target'}</span>;
      case 'belum_dapat_dinilai':
      default:
        return <span className="badge badge--gray">{labelText || 'Belum Dinilai'}</span>;
    }
  };

  return (
    <div
      style={{
        marginTop: 16,
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        background: '#fff',
        flexShrink: 0,
        minHeight: 'fit-content',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {/* Header Panel */}
      <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
            Panel Gizi & Status AKG (Satu Kali Makan MBG)
          </h4>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            Sasaran: <strong>{assessment.sasaranLabel}</strong> ({assessment.jenisKelamin})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>
            Kriteria Terpenuhi:
          </span>
          <span className={`badge ${jumlahKriteriaTerpenuhi >= 6 ? 'badge--green' : jumlahKriteriaTerpenuhi >= 4 ? 'badge--yellow' : 'badge--red'}`}>
            {jumlahKriteriaTerpenuhi} / 7
          </span>
        </div>
      </div>

      {/* Pesan Wajib Regulasi */}
      <div style={{ padding: '8px 16px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#1d4ed8' }}>
        <Info size={14} style={{ flexShrink: 0 }} />
        <span><strong>Pemberitahuan Resmi:</strong> {disclaimer}</span>
      </div>

      {/* Warning jika data gizi belum lengkap */}
      {warnings && warnings.length > 0 && (
        <div style={{ padding: '8px 16px', background: '#fffbeb', borderBottom: '1px solid #fef3c7', fontSize: 12, color: '#b45309' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 2 }}>
            <AlertTriangle size={14} /> Peringatan Kelengkapan Data Gizi:
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabel Evaluasi Zat Gizi */}
      <div style={{ overflowX: 'auto', padding: '12px 16px' }}>
        <table className="table" style={{ fontSize: 13, marginBottom: 0 }}>
          <thead>
            <tr>
              <th>Zat Gizi</th>
              <th>Total Menu</th>
              <th>Target MBG (30-35% AKG)</th>
              <th>Status Aturan (Resmi)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Energi (Kalori)</strong></td>
              <td><strong>{totalGizi.energiKkal} kkal</strong></td>
              <td>{targetPerMakan.energiMin} - {targetPerMakan.energiMax} kkal</td>
              <td>{renderBadge(statusKriteria.energi.status)}</td>
            </tr>
            <tr>
              <td>Protein</td>
              <td>{totalGizi.proteinG} g</td>
              <td>{targetPerMakan.proteinMin} - {targetPerMakan.proteinMax} g</td>
              <td>{renderBadge(statusKriteria.protein.status)}</td>
            </tr>
            <tr>
              <td>Lemak</td>
              <td>{totalGizi.lemakG} g</td>
              <td>{targetPerMakan.lemakMin} - {targetPerMakan.lemakMax} g</td>
              <td>{renderBadge(statusKriteria.lemak.status)}</td>
            </tr>
            <tr>
              <td>Karbohidrat</td>
              <td>{totalGizi.karbohidratG} g</td>
              <td>{targetPerMakan.karbohidratMin} - {targetPerMakan.karbohidratMax} g</td>
              <td>{renderBadge(statusKriteria.karbohidrat.status)}</td>
            </tr>
            <tr>
              <td>Serat</td>
              <td>{statusKriteria.serat.isComplete ? `${totalGizi.seratG} g` : '—'}</td>
              <td>≥ {targetPerMakan.seratMin} g</td>
              <td>{renderBadge(statusKriteria.serat.status)}</td>
            </tr>
            <tr>
              <td>Kalsium</td>
              <td>{statusKriteria.kalsium.isComplete ? `${totalGizi.kalsiumMg} mg` : '—'}</td>
              <td>≥ {targetPerMakan.kalsiumMin} mg</td>
              <td>{renderBadge(statusKriteria.kalsium.status)}</td>
            </tr>
            <tr>
              <td>Zat Besi</td>
              <td>{statusKriteria.besi.isComplete ? `${totalGizi.besiMg} mg` : '—'}</td>
              <td>≥ {targetPerMakan.besiMin} mg</td>
              <td>{renderBadge(statusKriteria.besi.status)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Panel Pembanding Machine Learning */}
      <div style={{ padding: '12px 16px', background: '#faf5ff', borderTop: '1px solid #f3e8ff' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="#9333ea" />
            <span style={{ fontSize: 13, fontWeight: 700, color: '#6b21a8' }}>
              Penilaian ML (Pembanding Kedua)
            </span>
          </div>

          <div>
            {hasilMl?.isModelAvailable ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge--purple">
                  Energi: {hasilMl.statusEnergiPembanding}
                </span>
                {hasilMl.selisihDenganAturan ? (
                  <span className="badge badge--yellow" title="Status ML berbeda dari aturan resmi">
                    ⚠️ Berbeda dari Aturan
                  </span>
                ) : (
                  <span className="badge badge--green" title="Status ML sejalan dengan aturan resmi">
                    ✓ Sejalan Aturan
                  </span>
                )}
              </div>
            ) : (
              <span className="badge badge--gray">
                {hasilMl?.statusEnergiPembanding || 'Model tidak tersedia'}
              </span>
            )}
          </div>
        </div>

        {/* Status Zat Gizi ML Lengkap */}
        {hasilMl?.isModelAvailable && hasilMl.statusProteinPembanding && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
              Protein: {hasilMl.statusProteinPembanding}
            </span>
            <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
              Lemak: {hasilMl.statusLemakPembanding}
            </span>
            <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
              Karbohidrat: {hasilMl.statusKarbohidratPembanding}
            </span>
            <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
              Serat: {hasilMl.statusSeratPembanding}
            </span>
            {hasilMl.statusKalsiumPembanding && (
              <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                Kalsium: {hasilMl.statusKalsiumPembanding}
              </span>
            )}
            {hasilMl.statusBesiPembanding && (
              <span style={{ fontSize: 11, background: '#f3e8ff', color: '#6b21a8', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                Besi: {hasilMl.statusBesiPembanding}
              </span>
            )}
          </div>
        )}

        <div style={{ fontSize: 11, color: '#7e22ce', marginTop: 6 }}>
          {hasilMl?.keterangan || 'Machine Learning bertindak sebagai penilai pembanding dan tidak menggantikan keputusan Aturan AKG resmi.'}
        </div>
      </div>
    </div>
  );
};
