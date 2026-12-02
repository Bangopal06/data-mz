let pgUstadz=1, pgBayarS3=1;
const PS_S3=15;

document.addEventListener('DOMContentLoaded', async () => {
  loadS3Stats(); loadUstadz(); loadBayarS3();
  initTabs('s3Tabs', t => {
    if (t==='paneUstadz') loadUstadz();
    else if (t==='paneBayarS3') loadBayarS3();
  });

  document.getElementById('btnTambahS3').addEventListener('click', () => {
    const tab = document.querySelector('#s3Tabs .tab.active').dataset.target;
    if (tab==='paneBayarS3') openModalBayarS3();
    else openModalUstadz();
  });

  ['srUstadz','flStUstadz'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', debounce(() => { pgUstadz=1; loadUstadz(); }));
    document.getElementById(id)?.addEventListener('change', () => { pgUstadz=1; loadUstadz(); });
  });
  ['srBayarS3','flBulanBayarS3'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', debounce(() => { pgBayarS3=1; loadBayarS3(); }));
    document.getElementById(id)?.addEventListener('change', () => { pgBayarS3=1; loadBayarS3(); });
  });

  await Promise.all([DB.sync('s3_ustadz'), DB.sync('s3_pembayaran'), DB.sync('petugas')]);
  loadS3Stats(); loadUstadz(); loadBayarS3();
});

function loadS3Stats() {
  const ustadz = DB.get('s3_ustadz');
  const bayar  = DB.get('s3_pembayaran');
  const bulanIni = new Date().toISOString().slice(0,7);
  const totalBulanIni = bayar.filter(b=>b.tgl_bayar?.startsWith(bulanIni)).reduce((s,b)=>s+(+b.nominal||0),0);
  const totalSemua = bayar.reduce((s,b)=>s+(+b.nominal||0),0);
  document.getElementById('s3Stats').innerHTML = `
    <div class="stat"><div class="stat-ico ic-purple">👨‍🏫</div><div class="stat-body"><div class="lbl">Ustadz/Ustadzah</div><div class="val">${ustadz.filter(u=>u.status==='aktif').length}</div><div class="sub">${ustadz.length} terdaftar</div></div></div>
    <div class="stat"><div class="stat-ico ic-green">💰</div><div class="stat-body"><div class="lbl">Sedekah Bulan Ini</div><div class="val rupiah" style="font-size:14px">${rupiah(totalBulanIni)}</div></div></div>
    <div class="stat"><div class="stat-ico ic-orange">📊</div><div class="stat-body"><div class="lbl">Total Sedekah</div><div class="val rupiah" style="font-size:14px">${rupiah(totalSemua)}</div></div></div>
  `;
}

// ===== DATA USTADZ/USTADZAH =====
function loadUstadz() {
  let data = DB.get('s3_ustadz');
  const sr = document.getElementById('srUstadz')?.value.toLowerCase()||'';
  const st = document.getElementById('flStUstadz')?.value||'';
  if (sr) data = data.filter(u=>u.nama.toLowerCase().includes(sr)||(u.panggilan||'').toLowerCase().includes(sr));
  if (st) data = data.filter(u=>u.status===st);
  document.getElementById('cntUstadz').textContent = data.length;
  const { items, total } = paginate(data, pgUstadz, PS_S3);
  const offset = (pgUstadz-1)*PS_S3;
  document.getElementById('tblUstadz').innerHTML = items.length ? items.map((u,i) => `
    <tr>
      <td style="text-align:center;color:var(--gray-400)">${offset+i+1}</td>
      <td style="font-weight:600">${u.nama}</td>
      <td style="font-size:12px">${u.panggilan||'-'}</td>
      <td style="font-size:12px">${u.amanah||'-'}</td>
      <td class="td-mono">${u.hp||'-'}</td>
      <td>${badge(u.status)}</td>
      <td><div class="td-actions">
        <button class="btn btn-success btn-sm" onclick="openModalBayarS3('${u.id}')">💰 Catat</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openModalUstadz('${u.id}')">✏️</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="hapusUstadz('${u.id}')">🗑️</button>
      </div></td>
    </tr>`).join('')
  : `<tr><td colspan="7"><div class="empty"><div class="ei">👨‍🏫</div><div class="et">Belum ada data ustadz/ustadzah</div></div></td></tr>`;
  renderPagination('pagUstadz', total, pgUstadz, PS_S3, 'goPgUstadz');
}
window.goPgUstadz = p => { pgUstadz=p; loadUstadz(); };

window.openModalUstadz = function(id=null) {
  const u = id ? DB.get('s3_ustadz').find(x=>x.id===id) : null;
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="ovUstadz">
    <div class="modal">
      <div class="modal-head"><h3>${u?'Edit':'Tambah'} Ustadz/Ustadzah</h3><button class="modal-close" onclick="closeModal('ovUstadz')">✕</button></div>
      <div class="modal-body">
        <div class="fgrid">
          <div class="fg fcol2"><label class="flabel">Nama Lengkap *</label><input id="uNama" class="fctrl" value="${u?.nama||''}"></div>
          <div class="fg"><label class="flabel">Panggilan</label><input id="uPanggilan" class="fctrl" value="${u?.panggilan||''}"></div>
          <div class="fg"><label class="flabel">Amanah / Jabatan</label><input id="uAmanah" class="fctrl" value="${u?.amanah||''}" placeholder="cth: Direktur, Sekretaris"></div>
          <div class="fg"><label class="flabel">No. HP</label><input id="uHP" class="fctrl" value="${u?.hp||''}"></div>
          <div class="fg"><label class="flabel">Status</label>
            <select id="uStatus" class="fctrl">
              <option value="aktif" ${u?.status==='aktif'||!u?'selected':''}>Aktif</option>
              <option value="tidak_aktif" ${u?.status==='tidak_aktif'?'selected':''}>Tidak Aktif</option>
            </select>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" onclick="closeModal('ovUstadz')">Batal</button>
        <button class="btn btn-primary" onclick="saveUstadz('${id||''}')">Simpan</button>
      </div>
    </div>
  </div>`);
};

window.saveUstadz = async function(id) {
  const nama = document.getElementById('uNama').value.trim();
  if (!nama) { toast('Nama wajib diisi','warn'); return; }
  const btn = document.querySelector('#ovUstadz .btn-primary');
  if (btn) { btn.disabled=true; btn.textContent='Menyimpan...'; }
  const payload = {
    nama,
    panggilan: document.getElementById('uPanggilan').value.trim(),
    amanah: document.getElementById('uAmanah').value.trim(),
    hp: document.getElementById('uHP').value.trim(),
    status: document.getElementById('uStatus').value
  };
  const r = id ? await DB.update('s3_ustadz',id,payload) : await DB.insert('s3_ustadz',payload);
  if (!r) { toast('Gagal menyimpan','err'); return; }
  await DB.sync('s3_ustadz', {force:true});
  toast(id?'Data diperbarui':'Ustadz/Ustadzah ditambahkan','ok');
  closeModal('ovUstadz'); loadS3Stats(); loadUstadz();
};

window.hapusUstadz = async function(id) {
  if (!await confirmDel()) return;
  if (!await DB.delete('s3_ustadz',id)) { toast('Gagal menghapus','err'); return; }
  await DB.sync('s3_ustadz', {force:true});
  toast('Dihapus','ok'); loadS3Stats(); loadUstadz();
};

// ===== MODAL CATAT SEDEKAH USTADZ =====
window.openModalBayarS3 = function(ustadzId=null) {
  const list = DB.get('s3_ustadz').filter(u=>u.status==='aktif');
  const opts = list.map(u=>`<option value="${u.id}" ${u.id===ustadzId?'selected':''}>${u.nama}${u.panggilan?' ('+u.panggilan+')':''}</option>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="ovBayarS3">
    <div class="modal">
      <div class="modal-head"><h3>💰 Catat Sedekah S3</h3><button class="modal-close" onclick="closeModal('ovBayarS3')">✕</button></div>
      <div class="modal-body">
        <div class="fgrid">
          <div class="fg fcol2"><label class="flabel">Ustadz/Ustadzah *</label>
            <select id="bS3Ustadz" class="fctrl">
              <option value="">-- Pilih --</option>${opts}
            </select>
          </div>
          <div class="fg"><label class="flabel">Nominal (Rp) *</label><input type="number" id="bS3Nominal" class="fctrl" placeholder="0"></div>
          <div class="fg"><label class="flabel">Tanggal *</label><input type="date" id="bS3Tgl" class="fctrl" value="${new Date().toISOString().split('T')[0]}"></div>
          <div class="fg"><label class="flabel">Petugas</label>${petugasSelect('bS3Petugas','')}</div>
          <div class="fg fcol2"><label class="flabel">Catatan</label><input id="bS3Catatan" class="fctrl" placeholder="Opsional"></div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" onclick="closeModal('ovBayarS3')">Batal</button>
        <button class="btn btn-primary" onclick="saveBayarS3()">Simpan</button>
      </div>
    </div>
  </div>`);
  initPetugasSelect('bS3Petugas');
};

window.saveBayarS3 = async function() {
  const ustadzId = document.getElementById('bS3Ustadz').value;
  const nominal = +document.getElementById('bS3Nominal').value;
  const tglBayar = document.getElementById('bS3Tgl').value;
  if (!ustadzId || !nominal || !tglBayar) { toast('Semua field wajib diisi','warn'); return; }
  const ustadz = DB.get('s3_ustadz').find(u=>u.id===ustadzId);
  const btn = document.querySelector('#ovBayarS3 .btn-primary');
  if (btn) { btn.disabled=true; btn.textContent='Menyimpan...'; }
  const payload = {
    ustadz_id: ustadzId,
    nama_ustadz: ustadz?.nama||'',
    amanah: ustadz?.amanah||'',
    nominal, tgl_bayar: tglBayar,
    petugas: getPetugas('bS3Petugas'),
    catatan: document.getElementById('bS3Catatan').value.trim()
  };
  const r = await DB.insert('s3_pembayaran', payload);
  if (!r) { toast('Gagal menyimpan','err'); return; }
  await DB.sync('s3_pembayaran', {force:true});
  toast('Sedekah S3 berhasil dicatat','ok');
  closeModal('ovBayarS3'); loadS3Stats(); loadBayarS3();
};

// ===== RIWAYAT SEDEKAH S3 =====
function loadBayarS3() {
  let data = DB.get('s3_pembayaran');
  const sr = document.getElementById('srBayarS3')?.value.toLowerCase()||'';
  const bln = document.getElementById('flBulanBayarS3')?.value||'';
  if (sr) data = data.filter(b=>(b.nama_ustadz||'').toLowerCase().includes(sr));
  if (bln) data = data.filter(b=>b.tgl_bayar?.slice(5,7)===bln);
  data.sort((a,b)=>new Date(b.tgl_bayar)-new Date(a.tgl_bayar));
  document.getElementById('cntBayarS3').textContent = data.length;
  const { items, total } = paginate(data, pgBayarS3, PS_S3);
  document.getElementById('tblBayarS3').innerHTML = items.length ? items.map(b=>`
    <tr>
      <td style="font-weight:600">${b.nama_ustadz||'-'}</td>
      <td style="font-size:12px">${b.amanah||'-'}</td>
      <td class="rupiah" style="font-weight:700;color:var(--success)">${rupiah(b.nominal)}</td>
      <td style="font-size:12px">${tgl(b.tgl_bayar)}</td>
      <td style="font-size:12px">${b.petugas||'-'}</td>
      <td style="font-size:12px;color:var(--gray-500)">${b.catatan||'-'}</td>
      <td><button class="btn btn-ghost btn-sm btn-icon" onclick="hapusBayarS3('${b.id}')">🗑️</button></td>
    </tr>`).join('')
  : `<tr><td colspan="7"><div class="empty"><div class="ei">💰</div><div class="et">Belum ada riwayat sedekah S3</div></div></td></tr>`;
  renderPagination('pagBayarS3', total, pgBayarS3, PS_S3, 'goPgBayarS3');
}
window.goPgBayarS3 = p => { pgBayarS3=p; loadBayarS3(); };

window.hapusBayarS3 = async function(id) {
  if (!await confirmDel()) return;
  if (!await DB.delete('s3_pembayaran',id)) { toast('Gagal menghapus','err'); return; }
  await DB.sync('s3_pembayaran', {force:true});
  toast('Dihapus','ok'); loadS3Stats(); loadBayarS3();
};

// ===== IMPORT EXCEL =====
window.importUstadz = function() {
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="ovImportUstadz">
    <div class="modal" style="max-width:500px">
      <div class="modal-head"><h3>⬆️ Import Data Ustadz S3</h3><button class="modal-close" onclick="closeModal('ovImportUstadz')">✕</button></div>
      <div class="modal-body">
        <div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:8px;padding:12px;margin-bottom:16px;font-size:12px">
          Format kolom: <code>nama, panggilan, amanah, hp</code><br>
          File bisa punya judul di baris atas — sistem otomatis deteksi header.<br><br>
          <button class="btn btn-outline btn-sm" onclick="downloadTemplateUstadz()">⬇️ Download Template</button>
        </div>
        <div class="fg"><label class="flabel">Pilih File Excel</label>
          <input type="file" id="fileUstadz" class="fctrl" accept=".xlsx,.xls,.csv">
        </div>
        <div id="importUstadzResult" style="margin-top:12px"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" onclick="closeModal('ovImportUstadz')">Tutup</button>
        <button class="btn btn-primary" onclick="prosesImportUstadz()">Import</button>
      </div>
    </div>
  </div>`);
};

window.downloadTemplateUstadz = function() {
  const headers = ['nama','panggilan','amanah','hp'];
  const contoh = [
    ['K.H. Ahmad Yunus, M.Pd.I','Abah Yai','Direktur','081234567890'],
    ['Muji Haryono, SE.','Ust Muji','Sekertaris','082345678901'],
    ['Dra. Ec. Ratnah Fairuz','Umi','General Manager','083456789012']
  ];
  if (typeof XLSX !== 'undefined') {
    const ws = XLSX.utils.aoa_to_sheet([headers,...contoh]);
    ws['!cols'] = [{wch:30},{wch:15},{wch:20},{wch:15}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ustadz S3');
    XLSX.writeFile(wb, 'Template_Ustadz_S3.xlsx');
  } else {
    const csv = [headers,...contoh].map(r=>r.map(c=>`"${c}"`).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download='Template_Ustadz_S3.csv'; a.click();
  }
  toast('Template didownload','ok');
};

window.prosesImportUstadz = async function() {
  const file = document.getElementById('fileUstadz').files[0];
  if (!file) { toast('Pilih file dulu','warn'); return; }
  const btn = document.querySelector('#ovImportUstadz .btn-primary');
  btn.disabled=true; btn.textContent='Memproses...';
  let allRows=[];
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf,{type:'array'});
    const ws = wb.Sheets[wb.SheetNames[0]];
    allRows = XLSX.utils.sheet_to_json(ws,{defval:'',header:1});
  } catch(e) { toast('Gagal membaca file','err'); btn.disabled=false; btn.textContent='Import'; return; }

  let headerIdx=0, maxText=0;
  for (let i=0;i<Math.min(allRows.length,10);i++) {
    const tc = allRows[i].filter(c=>isNaN(String(c||'').trim())&&String(c||'').trim().length>1).length;
    if (tc>maxText){maxText=tc;headerIdx=i;}
  }
  const headers = allRows[headerIdx].map(c=>String(c||'').toLowerCase().trim());
  const rows = allRows.slice(headerIdx+1).filter(r=>r.some(c=>c!==''&&c!==null));

  const iNama = headers.findIndex(h=>h.includes('nama'));
  const iPang = headers.findIndex(h=>h.includes('panggil'));
  const iAman = headers.findIndex(h=>h.includes('amanah')||h.includes('jabat'));
  const iHP = headers.findIndex(h=>h.includes('hp')||h.includes('telp')||h.includes('phone'));

  let sukses=0, skip=0;
  for (const row of rows) {
    const nama = iNama>=0 ? String(row[iNama]||'').trim() : '';
    if (!nama) { skip++; continue; }
    const r = await DB.insert('s3_ustadz', {
      nama,
      panggilan: iPang>=0?String(row[iPang]||'').trim():'',
      amanah: iAman>=0?String(row[iAman]||'').trim():'',
      hp: iHP>=0?String(row[iHP]||'').trim():'',
      status:'aktif'
    });
    if (r) sukses++; else skip++;
  }
  await DB.sync('s3_ustadz',{force:true});
  document.getElementById('importUstadzResult').innerHTML=`
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div class="stat"><div class="stat-ico ic-green">✅</div><div class="stat-body"><div class="lbl">Berhasil</div><div class="val">${sukses}</div></div></div>
      <div class="stat"><div class="stat-ico ic-yellow">⏭️</div><div class="stat-body"><div class="lbl">Dilewati</div><div class="val">${skip}</div></div></div>
    </div>
    <div style="margin-top:8px;font-size:12px;color:var(--success);font-weight:600">${sukses} ustadz/ustadzah berhasil diimport!</div>`;
  btn.disabled=false; btn.textContent='Import';
  loadS3Stats(); loadUstadz();
};

window.exportS3 = function() {
  const tab = document.querySelector('#s3Tabs .tab.active').dataset.target;
  const rows = tab === 'paneBayarS3'
    ? DB.get('s3_pembayaran').map(b=>({ nama_ustadz:b.nama_ustadz||'-', amanah:b.amanah||'-', nominal:b.nominal, tgl_bayar:b.tgl_bayar||'', petugas:b.petugas||'-', catatan:b.catatan||'' }))
    : DB.get('s3_ustadz').map(u=>({ nama:u.nama, panggilan:u.panggilan||'-', amanah:u.amanah||'-', hp:u.hp||'-', status:u.status }));
  exportExcel(rows, 'DataS3', 'S3');
};
