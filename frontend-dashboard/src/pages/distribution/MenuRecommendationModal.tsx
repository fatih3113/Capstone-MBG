import { useState } from 'react';
import { Sparkles, Check, X, AlertCircle } from 'lucide-react';
import { akgApi } from '@/api/endpoints';

interface RecommendedMenu {
  id: string;
  components: Array<{
    food_id: string;
    food_name: string;
    category: string;
    portion_gram: number;
  }>;
  total_nutrition: {
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
  };
  status_aturan: string;
  score: number;
  reason: string;
}

interface MenuRecommendationModalProps {
  sasaran: string;
  schoolId: string;
  tanggal?: string;
  onSelectMenu: (items: Array<{ foodId: string; portionGram: number }>) => void;
  onClose: () => void;
}

export function MenuRecommendationModal({
  sasaran,
  schoolId,
  tanggal,
  onSelectMenu,
  onClose,
}: MenuRecommendationModalProps) {
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendedMenu[]>([]);
  const [feedbackNote, setFeedbackNote] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const fetchRecommendations = async () => {
    if (!schoolId) {
      setError('Silakan pilih lembaga / sekolah terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await akgApi.recommendMenu({
        sasaran,
        schoolId,
        tanggal,
        limit: 5,
      });
      if (res.data?.success) {
        setRecommendations(res.data.data as any || []);
        setFeedbackNote((res.data as any).feedbackStatusNote || '');
        setLoaded(true);
      } else {
        setError('Gagal mendapatkan rekomendasi menu.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Terjadi kesalahan saat memanggil sistem saran menu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal modal--lg"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 860, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal__header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ background: '#ecfdf5', padding: 8, borderRadius: 10, color: '#059669' }}>
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="modal__title" style={{ fontSize: 18 }}>Saran Kombinasi Menu MBG</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                Disusun berbasis aturan gizi satu kali makan (30-35% AKG) dan ranking disukai & variasi Machine Learning
              </p>
            </div>
          </div>
          <button className="modal__close" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="modal__body" style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {!loaded && !loading && (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <p style={{ color: '#475569', fontSize: 14, marginBottom: 16 }}>
                Klik tombol di bawah untuk menghasilkan 5 rekomendasi kombinasi menu terbaik untuk sasaran ini.
              </p>
              <button
                type="button"
                className="btn btn--primary"
                onClick={fetchRecommendations}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px' }}
              >
                <Sparkles size={16} /> Buat Saran Menu Sekarang
              </button>
            </div>
          )}

          {loading && (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
              <div className="spinner" style={{ margin: '0 auto 12px' }} />
              <p style={{ fontSize: 14 }}>Sedang menyusun kombinasi menu dan menghitung status AKG serta skor variasi...</p>
            </div>
          )}

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 12, color: '#dc2626', display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16 }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: 13 }}>{error}</span>
            </div>
          )}

          {feedbackNote && (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 12, color: '#475569' }}>
              ℹ️ <strong>Status Feedback:</strong> {feedbackNote}
            </div>
          )}

          {loaded && recommendations.length === 0 && (
            <div style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
              Tidak ada kombinasi menu yang memenuhi kriteria. Pastikan SPPG memiliki daftar makanan aktif yang mencakup karbohidrat, lauk, dan sayuran.
            </div>
          )}

          {recommendations.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: 16,
                    background: idx === 0 ? '#f0fdf4' : '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          background: idx === 0 ? '#10b981' : '#64748b',
                          color: '#fff',
                          borderRadius: 6,
                          padding: '2px 8px',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        Pilihan #{idx + 1}
                      </span>
                      <span
                        style={{
                          background: rec.status_aturan === 'dalam_rentang' ? '#dcfce7' : '#fee2e2',
                          color: rec.status_aturan === 'dalam_rentang' ? '#15803d' : '#b91c1c',
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {rec.status_aturan === 'dalam_rentang' ? 'Sesuai Target AKG' : rec.status_aturan}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => {
                        const formItems = rec.components.map((c) => ({
                          foodId: c.food_id,
                          portionGram: c.portion_gram,
                        }));
                        onSelectMenu(formItems);
                        onClose();
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <Check size={14} /> Pakai Menu Ini
                    </button>
                  </div>

                  {/* Komponen Makanan */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    {rec.components.map((comp) => (
                      <div
                        key={comp.food_id}
                        style={{
                          background: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          borderRadius: 8,
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                      >
                        <strong>{comp.food_name}</strong> ({comp.portion_gram}g)
                        <span style={{ color: '#64748b', marginLeft: 4 }}>· {comp.category}</span>
                      </div>
                    ))}
                  </div>

                  {/* Total Zat Gizi */}
                  <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#334155', background: '#ffffff', padding: '6px 12px', borderRadius: 6, border: '1px solid #f1f5f9', marginBottom: 8 }}>
                    <span>⚡ <strong>{rec.total_nutrition.calories}</strong> kkal</span>
                    <span>🥩 P: <strong>{rec.total_nutrition.protein}</strong>g</span>
                    <span>🥑 L: <strong>{rec.total_nutrition.fat}</strong>g</span>
                    <span>🍚 K: <strong>{rec.total_nutrition.carbs}</strong>g</span>
                  </div>

                  {/* Alasan Rekomendasi */}
                  <p style={{ margin: 0, fontSize: 12, color: '#475569', fontStyle: 'italic' }}>
                    💡 <strong>Alasan Rekomendasi:</strong> {rec.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal__footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Tutup</button>
        </div>
      </div>
    </div>
  );
}
