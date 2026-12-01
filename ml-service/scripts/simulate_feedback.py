"""
Skrip Simulasi Data Feedback & Rating Siswa untuk Demo dan Evaluasi ML
LABEL: SIMULASI (TIDAK MASUK DATABASE PRODUKSI SECARA DEFAULT)
"""

import os
import random
import json
import argparse
from datetime import datetime, timedelta

SAMPLE_SUGGESTIONS = [
    "Ayamnya sangat gurih dan empuk, siswa sangat suka!",
    "Sayur bayamnya segar tapi kuahnya agak sedikit tawar.",
    "Porsi nasinya pas untuk anak usia SMP.",
    "Buah semangkanya manis dan segar.",
    "Tempe gorengnya agak terlalu keras, mungkin bisa dikurangi waktu menggorengnya.",
    "Menu hari ini habis semua tanpa sisa di piring siswa.",
    "Ikan goreng tidak bau amis, sangat disukai anak-anak."
]

def generate_simulation_data(count: int = 350, sppg_id: str = "demo-sppg"):
    data = []
    now = datetime.now()
    for i in range(count):
        submitted_at = now - timedelta(days=random.randint(0, 30), hours=random.randint(1, 12))
        satisfaction = random.choices([3, 4, 5], weights=[0.2, 0.4, 0.4])[0]
        consumption = random.choices(["habis", "sisa_sedikit", "sisa_banyak"], weights=[0.75, 0.20, 0.05])[0]

        entry = {
            "simulation_id": f"sim_{i+1}",
            "is_simulation": True,
            "label": "SIMULASI_DEMO",
            "sppg_id": sppg_id,
            "submitted_at": submitted_at.isoformat(),
            "taste_rating": satisfaction,
            "satisfaction_rating": satisfaction,
            "consumption_status": consumption,
            "is_finished": consumption == "habis",
            "suggestion": random.choice(SAMPLE_SUGGESTIONS)
        }
        data.append(entry)
    return data

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulate feedback data for ML demonstration")
    parser.add_argument("--count", type=int, default=350, help="Jumlah feedback yang disimulasikan")
    parser.add_argument("--output", type=str, default="simulated_feedbacks.json", help="File output JSON")
    args = parser.parse_args()

    feedbacks = generate_simulation_data(args.count)
    output_path = os.path.join(os.path.dirname(__file__), args.output)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(feedbacks, f, indent=2)

    print(f"[SIMULASI] Berhasil membuat {len(feedbacks)} data feedback simulasi ke: {output_path}")
    print("[CATATAN] Data ini berlabel SIMULASI dan tidak dimasukkan ke database produksi.")
