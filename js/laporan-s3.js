const BLN_S3 = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

document.addEventListener('DOMContentLoaded', async () => {
  initFilterS3();
  renderLapS3();
  await Promise.all([DB.sync('s3_ustadz'), DB.sync('s3_pembayaran')]);
  initFilterS3();
  renderLapS3();
});

function initFilterS3() {
  const now = new Date();
  const y = now.getFullYear();
  document.getElementById('s3Tahun').innerHTML = [y,y-1,y-2].map(t=>`<option value="${t}" ${t===y?'selected':''}>${t}</option>`).join('');
  if (!document.getElementById('s3Bulan').value)
    document.getElementById('s3Bulan').value = String(now.getMonth()+1).padStart(2,'0');
}

window.renderLapS3 = function() {
  const tahun = document.getElementById('s3Tahun').value;
  const bulan = document.getElementById('s3Bulan').value;
  const periode = bulan ? `${tahun}-${bulan}` : tahun;
  const label  = bulan ? `${BLN_S3[+bulan-1]} ${tahun}` : `Tahun ${tahun}`;

  const ustadz = DB.get('s3_ustadz');
  let bayar = DB.get('s3_pembayaran').filter(b=>(b.tgl_bayar||'').startsWith(periode));

  const total = bayar.reduce((s,b)=>s+(+b.nominal||0),0);
  const unik  = new Set(bayar.map(b=>b.ustadz_id)).size;

  document.getElementById('s3LapStats').innerHTML = `
    <div class="stat"><div class="stat-ico ic-purple">👨‍🏫</div><div class="stat-body"><div class="lbl">Ustadz Aktif</div><div class="val">${ustadz.filter(u=>u.status==='aktif').length}</div><div class="sub">${ustadz.length} total</div></div></div>
    <div class="stat"><div class="stat-ico ic-green">💚</div><div class="stat-body"><div class="lbl">Setor ${label}</div><div class="val">${bayar.length}</div><div class="sub">${unik} ustadz unik</div></div></div>
    <div class="stat"><div class="stat-ico ic-orange">💰</div><div class="stat-body"><div class="lbl">Total ${label}</div><div class="val rupiah" style="font-size:14px">${rupiah(total)}</div></div></div>
  `;

  // Rekap per ustadz
  const rekapUstadz = ustadz.map(u => {
    const bu = bayar.filter(b=>b.ustadz_id===u.id);
    return { ...u, jml:bu.length, total:bu.reduce((s,b)=>s+(+b.nominal||0),0) };
  }).sort((a,b)=>b.total-a.total);

  document.getElementById('s3TblUstadz').innerHTML = rekapUstadz.length ? rekapUstadz.map(u=>`<tr>
    <td style="font-weight:600">${u.nama}</td>
    <td style="font-size:12px">${u.panggilan||'-'}</td>
    <td style="font-size:12px">${u.amanah||'-'}</td>
    <td style="text-align:center">${u.jml||'—'}</td>
    <td class="rupiah" style="font-weight:700;color:var(--success)">${u.total?rupiah(u.total):'—'}</td>
    <td>${badge(u.status)}</td>
  </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--gray-400)">Tidak ada data</td></tr>`;

  const grandUstadz = rekapUstadz.reduce((s,u)=>s+u.total,0);
  document.getElementById('s3FootUstadz').innerHTML = rekapUstadz.length ? `
    <tr><td colspan="3">TOTAL (${rekapUstadz.filter(u=>u.jml>0).length} ustadz setor)</td>
    <td style="text-align:center">${rekapUstadz.reduce((s,u)=>s+u.jml,0)}</td>
    <td class="rupiah">${rupiah(grandUstadz)}</td><td></td></tr>` : '';

  // Riwayat sedekah
  const sorted = [...bayar].sort((a,b)=>new Date(b.tgl_bayar)-new Date(a.tgl_bayar));
  document.getElementById('s3CntRiwayat').textContent = sorted.length;
  document.getElementById('s3CntBayar').textContent   = sorted.length;
  document.getElementById('s3TblBayar').innerHTML = sorted.length ? sorted.map(b=>`<tr>
    <td style="font-weight:600">${b.nama_ustadz||'-'}</td>
    <td style="font-size:12px">${b.amanah||'-'}</td>
    <td class="rupiah" style="font-weight:700;color:var(--success)">${rupiah(b.nominal)}</td>
    <td style="font-size:12px">${tgl(b.tgl_bayar)}</td>
    <td style="font-size:12px">${b.petugas||'-'}</td>
    <td style="font-size:12px;color:var(--gray-500)">${b.catatan||'-'}</td>
  </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--gray-400)">Tidak ada data</td></tr>`;

  const totBayar = sorted.reduce((s,b)=>s+(+b.nominal||0),0);
  document.getElementById('s3FootBayar').innerHTML = sorted.length ? `
    <tr><td colspan="2">TOTAL (${sorted.length} transaksi)</td>
    <td class="rupiah">${rupiah(totBayar)}</td><td colspan="3"></td></tr>` : '';

  // Rekap bulanan
  let grandBulan=0, grandJml=0;
  const allBayar = DB.get('s3_pembayaran').filter(b=>(b.tgl_bayar||'').startsWith(tahun));
  const bRows = Array.from({length:12},(_,idx)=>{
    const mb = String(idx+1).padStart(2,'0');
    const bm = allBayar.filter(b=>b.tgl_bayar?.slice(5,7)===mb);
    const tot = bm.reduce((s,b)=>s+(+b.nominal||0),0);
    const unikBulan = new Set(bm.map(b=>b.ustadz_id)).size;
    grandBulan+=tot; grandJml+=bm.length;
    const isNow = new Date().getMonth()===idx && String(new Date().getFullYear())===tahun;
    return `<tr style="${isNow?'background:#faf5ff;font-weight:600':''}">
      <td>${BLN_S3[idx]} ${tahun}${isNow?' 🔵':''}</td>
      <td style="text-align:center">${bm.length||'—'}</td>
      <td style="text-align:center">${unikBulan||'—'}</td>
      <td class="rupiah" style="font-weight:700;color:${tot?'var(--success)':'var(--gray-400)'}">${tot?rupiah(tot):'—'}</td>
      <td class="rupiah" style="color:var(--gray-500)">${unikBulan&&tot?rupiah(Math.round(tot/unikBulan)):'—'}</td>
    </tr>`;
  });
  document.getElementById('s3TblBulanan').innerHTML = bRows.join('');
  document.getElementById('s3FootBulanan').innerHTML = `
    <tr style="background:var(--gray-800);color:white">
      <td style="padding:10px 14px">TOTAL ${tahun}</td>
      <td style="padding:10px 14px;text-align:center">${grandJml}</td>
      <td style="padding:10px 14px"></td>
      <td class="rupiah" style="padding:10px 14px">${rupiah(grandBulan)}</td>
      <td style="padding:10px 14px"></td>
    </tr>`;
};

window.exportLapS3 = function() {
  const tahun = document.getElementById('s3Tahun').value;
  const bulan = document.getElementById('s3Bulan').value;
  const periode = bulan ? `${tahun}-${bulan}` : tahun;
  const label  = bulan ? `${BLN_S3[+bulan-1]}_${tahun}` : tahun;
  const data = DB.get('s3_pembayaran').filter(b=>(b.tgl_bayar||'').startsWith(periode)).map(b=>({
    nama_ustadz: b.nama_ustadz||'-', amanah: b.amanah||'-',
    nominal: b.nominal, tgl_bayar: b.tgl_bayar||'',
    petugas: b.petugas||'-', catatan: b.catatan||''
  }));
  if (!data.length) { toast('Tidak ada data','warn'); return; }
  exportExcel(data, `LaporanS3_${label}`, 'S3 Ustadz');
};

window.switchTabLapS3 = function(tab) {
  const map = {
    semua: ['s3PaneUstadz','s3PaneRiwayat','s3PaneRekap'],
    ustadz: ['s3PaneUstadz'],
    riwayat: ['s3PaneRiwayat'],
    rekap: ['s3PaneRekap']
  };
  const all  = ['s3PaneUstadz','s3PaneRiwayat','s3PaneRekap'];
  const tabs = ['s3TabSemua','s3TabUstadz','s3TabRiwayat','s3TabRekap'];
  all.forEach(p=>{const e=document.getElementById(p);if(e)e.style.display='none';});
  tabs.forEach(t=>{const e=document.getElementById(t);if(e)e.classList.remove('active');});
  (map[tab]||all).forEach(p=>{const e=document.getElementById(p);if(e)e.style.display='';});
  const tid='s3Tab'+tab.charAt(0).toUpperCase()+tab.slice(1);
  const te=document.getElementById(tid);if(te)te.classList.add('active');
};

document.addEventListener('DOMContentLoaded',()=>{ setTimeout(()=>switchTabLapS3('semua'),50); });
