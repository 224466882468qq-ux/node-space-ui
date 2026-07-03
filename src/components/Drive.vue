<template>
  <div class="drive">
    <div class="drive-header">
      <div>
        <h2>📁 共享网盘</h2>
        <p class="sub">所有人共用 · {{ userCount }} 人使用中</p>
      </div>
      <div class="header-btns">
        <label class="btn btn-outline" :class="{ disabled: uploading || isFull }" v-if="!isFull">
          + 上传文件
          <input type="file" multiple @change="onFilesSelect" hidden :disabled="uploading || isFull" />
        </label>
        <label class="btn btn-primary" :class="{ disabled: uploading || isFull }" v-if="!isFull">
          📁 上传文件夹
          <input type="file" webkitdirectory multiple @change="onFolderSelect" hidden :disabled="uploading || isFull" />
        </label>
        <span class="full-badge" v-if="downloadsExceeded">🚫 并发下载已满({{ maxConcurrent }}人)，暂停</span>
        <span class="full-badge warn" v-else-if="usedSize >= maxSize">⚠️ 容量已满</span>
      </div>
    </div>

    <!-- Ring Chart + Stats -->
    <div class="drive-hero">
      <div class="ring-card">
        <div class="ring-wrap">
          <svg viewBox="0 0 140 140">
            <circle cx="70" cy="70" r="58" fill="none" stroke="#eee" stroke-width="12"/>
            <circle cx="70" cy="70" r="58" fill="none" :stroke="ringColor" stroke-width="12"
              stroke-linecap="round" transform="rotate(-90 70 70)"
              :stroke-dasharray="ringDash" class="ring-arc"/>
          </svg>
          <div class="ring-center">
            <span class="ring-value">{{ percent }}%</span>
            <span class="ring-sub">已用</span>
          </div>
        </div>
        <div class="ring-stats">
          <div class="rstat"><span class="rstat-label">已用空间</span><span class="rstat-val">{{ formatSize(usedSize) }}</span></div>
          <div class="rstat"><span class="rstat-label">总容量</span><span class="rstat-val">10 GB</span></div>
          <div class="rstat"><span class="rstat-label">文件数量</span><span class="rstat-val">{{ fileCount }} 个</span></div>
          <div class="rstat"><span class="rstat-label">使用人数</span><span class="rstat-val">{{ userCount }} 人</span></div>
          <div class="rstat warn"><span class="rstat-label">正在下载</span><span class="rstat-val" :style="{ color: downloadsExceeded ? '#ef4444' : '' }">{{ activeDownloads }} / {{ maxConcurrent }} 人</span></div>
          <div class="rstat"><span class="rstat-label">宽带状态</span><span class="rstat-val" :style="{ color: downloadsExceeded ? '#ef4444' : '#34c759' }">{{ downloadsExceeded ? '已满载' : '正常' }}</span></div>
        </div>
      </div>
    </div>

    <!-- Upload Progress -->
    <div class="progress-wrap" v-if="uploading">
      <div class="progress-bar"><div class="progress-fill" :style="{ width: uploadPct + '%' }"></div></div>
      <span>{{ uploadPct }}%</span>
    </div>

    <!-- Drop Zone -->
    <div class="dropzone" :class="{ over: dragging }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop">
      📂 拖拽文件或文件夹到此处上传
    </div>

    <!-- Breadcrumb -->
    <div class="breadcrumb" v-if="currentFolder">
      <span class="crumb" @click="currentFolder = ''">📁 全部文件</span>
      <span class="sep">/</span>
      <template v-for="(part, i) in currentFolder.split('/')" :key="i">
        <span class="crumb" @click="currentFolder = currentFolder.split('/').slice(0, i+1).join('/')">{{ part }}</span>
        <span class="sep" v-if="i < currentFolder.split('/').length - 1">/</span>
      </template>
      <button class="folder-action" @click="downloadFolder">⬇ 下载文件夹</button>
      <button class="folder-action danger" @click="deleteFolder">🗑 删除文件夹</button>
    </div>

    <!-- Folder Cards -->
    <div class="file-grid" v-if="Object.keys(subFolders).length || currentFiles.length">
      <div class="file-card folder" v-for="(items, name) in subFolders" :key="name" @dblclick="currentFolder = name">
        <div class="card-icon">📁</div>
        <div class="card-name">{{ name.split('/').pop() }}</div>
        <div class="card-meta">{{ items.length }} 项</div>
      </div>
      <!-- File Cards -->
      <div class="file-card" v-for="f in currentFiles" :key="f.id" @dblclick="downloadFile(f)">
        <div class="card-icon">
          <img v-if="isImage(f.fileType)" :src="'/uploads/drive/' + f.filename" @error="e => e.target.style.display='none'" />
          <span v-else class="emoji">{{ fileEmoji(f.fileType) }}</span>
        </div>
        <div class="card-name" :title="f.originalName">{{ f.originalName }}</div>
        <div class="card-meta">{{ formatSize(f.fileSize) }} · {{ f.uploaderName || '未知' }}</div>
        <div class="card-actions">
          <button @click.stop="downloadFile(f)" title="下载">⬇</button>
          <button @click.stop="deleteFile(f)" title="删除">🗑</button>
        </div>
      </div>
    </div>

    <!-- Empty -->
    <div class="empty" v-else>
      <div class="empty-icon">📂</div>
      <p>网盘空空如也</p>
      <p class="hint">上传文件或拖拽文件夹到上方区域</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const authStore = useAuthStore()
const allFiles = ref([])
const usedSize = ref(0)
const maxSize = 10 * 1024 * 1024 * 1024
const uploading = ref(false)
const uploadPct = ref(0)
const dragging = ref(false)
const currentFolder = ref('')
const userCount = ref(0)
const activeDownloads = ref(0)
const maxConcurrent = ref(5)
const downloadsExceeded = ref(false)

const RING = 2 * Math.PI * 58
const percent = computed(() => Math.min(Math.round(usedSize.value / maxSize * 100), 100))
const ringDash = computed(() => { const p = percent.value / 100; return `${RING * p} ${RING * (1 - p)}` })
const ringColor = computed(() => downloadsExceeded.value ? '#ef4444' : percent.value > 80 ? '#f59e0b' : '#ff6b81')
const isFull = computed(() => usedSize.value >= maxSize || downloadsExceeded.value)
const fileCount = computed(() => allFiles.value.length)

const folderMap = computed(() => {
  const map = {}
  for (const f of allFiles.value) {
    const p = f.folderPath || ''
    if (!map[p]) map[p] = []
    map[p].push(f)
  }
  return map
})

const subFolders = computed(() => {
  const prefix = currentFolder.value ? currentFolder.value + '/' : ''
  const result = {}
  for (const p of Object.keys(folderMap.value)) {
    if (!p || p === currentFolder.value) continue
    if (!p.startsWith(prefix)) continue
    const sub = p.slice(prefix.length)
    const slash = sub.indexOf('/')
    const name = slash === -1 ? sub : sub.slice(0, slash)
    const full = prefix + name
    if (result[full]) continue
    let count = 0
    for (const [pp, ff] of Object.entries(folderMap.value)) {
      if (pp === full || pp.startsWith(full + '/')) count += ff.length
    }
    result[full] = Array(count)
  }
  return result
})

const currentFiles = computed(() => folderMap.value[currentFolder.value] || [])

function formatSize(n) {
  if (!n) return '0 B'
  if (n >= 1e9) return (n/1e9).toFixed(2) + ' GB'
  if (n >= 1e6) return (n/1e6).toFixed(1) + ' MB'
  if (n >= 1e3) return Math.round(n/1e3) + ' KB'
  return n + ' B'
}

function isImage(t) { return /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(t || '') }
function fileEmoji(t) {
  const x = (t || '').replace(/^\./, '').toLowerCase()
  return { jpg:'🖼️',jpeg:'🖼️',png:'🖼️',gif:'🖼️',webp:'🖼️',svg:'🖼️',bmp:'🖼️',
           mp4:'🎬',mov:'🎬',avi:'🎬',webm:'🎬',
           mp3:'🎵',wav:'🎵',ogg:'🎵',flac:'🎵',m4a:'🎵',aac:'🎵',
           pdf:'📕',zip:'📦',rar:'📦','7z':'📦',tar:'📦',gz:'📦',
           doc:'📄',docx:'📄',xls:'📊',xlsx:'📊',ppt:'📽️',pptx:'📽️',
           txt:'📝',psd:'🎨',exe:'⚙️',apk:'📱',iso:'💿' }[x] || '📄'
}

async function loadFiles() {
  try {
    const r = await api.get('/drive')
    allFiles.value = r.files || []
    usedSize.value = r.usedSize || 0
    userCount.value = r.userCount || 0
    activeDownloads.value = r.activeDownloads || 0
    maxConcurrent.value = r.maxConcurrent || 5
    downloadsExceeded.value = r.downloadsExceeded || false
  } catch (e) { console.error('loadFiles:', e) }
}

// Upload
async function doUpload(list) {
  if (!list?.length) return
  uploading.value = true; uploadPct.value = 0
  let ok = 0; const failed = []; const token = authStore.token
  for (let i = 0; i < list.length; i++) {
    const file = list[i]
    try {
      const buffer = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsArrayBuffer(file) })
      const fd = new FormData(); fd.append('file', new Blob([buffer], { type: file.type || 'application/octet-stream' }), file.name)
      const rp = file.webkitRelativePath || ''; let folder = rp ? rp.split('/').slice(0, -1).join('/') : ''
      // 中文编码修复：先尝试 encodeURIComponent 再 decode，确保浏览器→服务器UTF8一致性
      if (folder) {
        try { folder = decodeURIComponent(encodeURIComponent(folder)) } catch {}
        fd.append('folder', folder)
      }
      const res = await fetch('/api/drive/upload', { method: 'POST', body: fd, headers: { Authorization: 'Bearer ' + token } })
      if (res.status === 401) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; return }
      if (res.ok) ok++; else { const e = await res.json().catch(() => ({})); failed.push(file.name + ': ' + (e.error || res.status)) }
    } catch (e) { failed.push(file.name + ': 读取失败') }
    uploadPct.value = Math.round((i + 1) / list.length * 100)
  }
  uploading.value = false; uploadPct.value = 0
  if (failed.length) ElMessage.warning(ok + '/' + list.length + ' 成功，失败: ' + failed.slice(0, 3).join(', '))
  else ElMessage.success(ok + ' 个上传成功')
  loadFiles()
}
function onFilesSelect(e) { doUpload(e.target.files); e.target.value = '' }
function onFolderSelect(e) { doUpload(e.target.files); e.target.value = '' }

async function onDrop(e) {
  dragging.value = false; const items = e.dataTransfer?.items; if (!items) return
  const all = []
  for (const item of items) {
    if (item.kind !== 'file') continue
    const entry = item.webkitGetAsEntry?.()
    if (entry) {
      const r = await walkEntry(entry); if (Array.isArray(r)) all.push(...r); else all.push(r)
    } else all.push(item.getAsFile())
  }
  for (const f of all) {
    let folderPath = f._folder || ''
    try { folderPath = decodeURIComponent(encodeURIComponent(folderPath)) } catch {}
    if (folderPath) Object.defineProperty(f, 'webkitRelativePath', { value: folderPath + '/' + f.name, configurable: true })
  }
  doUpload(all)
}
async function walkEntry(entry, base = '') {
  if (entry.isFile) { const file = await new Promise(r => entry.file(r)); if (base) file._folder = base; return file }
  if (entry.isDirectory) { const reader = entry.createReader(); const allEntries = []; const readBatch = () => new Promise(r => reader.readEntries(a => { allEntries.push(...a); a.length ? readBatch().then(r) : r() })); await readBatch(); const results = []; const p = base ? base + '/' + entry.name : entry.name; for (const e of allEntries) { const r = await walkEntry(e, p); if (Array.isArray(r)) results.push(...r); else results.push(r) } return results }
  return []
}

// Download
async function downloadFile(f) {
  try {
    const res = await fetch('/api/drive/' + f.id + '/download', { headers: { Authorization: 'Bearer ' + authStore.token } })
    if (!res.ok) return ElMessage.error('下载失败')
    const blob = await res.blob(); const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = f.originalName; a.click(); URL.revokeObjectURL(url)
  } catch { ElMessage.error('下载失败') }
}

async function downloadFolder() {
  const ids = allFiles.value.filter(f => f.folderPath === currentFolder.value || f.folderPath.startsWith(currentFolder.value + '/')).map(f => f.id)
  if (!ids.length) return ElMessage.warning('文件夹为空')
  batchDownload(ids)
}

async function batchDownload(ids) {
  try {
    const res = await fetch('/api/drive/batch-download', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authStore.token }, body: JSON.stringify({ ids }) })
    if (!res.ok) return ElMessage.error('下载失败')
    const blob = await res.blob(); const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'files.zip'; a.click(); URL.revokeObjectURL(url)
  } catch { ElMessage.error('下载失败') }
}

async function deleteFile(f) {
  try {
    await ElMessageBox.confirm('删除「' + f.originalName + '」？', '确认', { type: 'warning' })
    await api.delete('/drive/' + f.id)
    ElMessage.success('已删除'); loadFiles()
  } catch (e) { if (e !== 'cancel' && e !== 'close') console.error('deleteFile:', e) }
}

async function deleteFolder() {
  const files = allFiles.value.filter(f => f.folderPath === currentFolder.value || f.folderPath.startsWith(currentFolder.value + '/'))
  try {
    await ElMessageBox.confirm('删除整个「' + currentFolder.value.split('/').pop() + '」文件夹及 ' + files.length + ' 个文件？', '确认删除', { type: 'warning' })
    for (const f of files) await api.delete('/drive/' + f.id)
    currentFolder.value = ''; ElMessage.success('已删除'); loadFiles()
  } catch (e) { if (e !== 'cancel' && e !== 'close') console.error('deleteFolder:', e) }
}

onMounted(loadFiles)
</script>

<style scoped>
.drive { max-width: 900px; margin: 0 auto; }
.drive-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.drive-header h2 { font-size: 22px; font-weight: 700; }
.sub { font-size: 12px; color: #999; margin-top: 2px; }
.header-btns { display: flex; gap: 8px; }
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 18px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; transition: .15s; border: none; }
.btn-primary { background: #ff6b81; color: #fff; } .btn-primary:hover { background: #e55a6f; }
.btn-outline { background: #fff; color: #555; border: 1px solid #ddd; } .btn-outline:hover { background: #fafafa; }
.btn.disabled { opacity: 0.5; pointer-events: none; }

.storage-bar { height: 6px; background: #eee; border-radius: 3px; margin-bottom: 16px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 3px; transition: width .4s, background .4s; }

/* ── Ring Chart Hero ── */
.drive-hero { margin-bottom: 20px; }
.ring-card { display: flex; align-items: center; gap: 28px; padding: 24px; background: #fff; border-radius: 18px; box-shadow: var(--shadow); }
.ring-wrap { width: 100px; height: 100px; position: relative; flex-shrink: 0; }
.ring-wrap svg { width: 100%; height: 100%; }
.ring-arc { transition: stroke-dasharray 0.6s, stroke 0.6s; }
.ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ring-value { font-size: 22px; font-weight: 700; color: #1d1d1f; line-height: 1; }
.ring-sub { font-size: 10px; color: #bbb; }
.ring-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; flex: 1; }
.rstat { display: flex; flex-direction: column; }
.rstat-label { font-size: 11px; color: #bbb; }
.rstat-val { font-size: 15px; font-weight: 600; color: #1d1d1f; }

.full-badge { padding: 8px 16px; background: #fef2f2; color: #ef4444; border-radius: 20px; font-size: 13px; font-weight: 600; }

.progress-wrap { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.progress-bar { flex: 1; height: 4px; background: #eee; border-radius: 2px; overflow: hidden; }
.progress-fill { height: 100%; background: #ff6b81; border-radius: 2px; transition: width .3s; }

.dropzone { padding: 20px; border: 2px dashed #ddd; border-radius: 14px; text-align: center; color: #bbb; font-size: 13px; transition: .2s; margin-bottom: 16px; cursor: pointer; }
.dropzone:hover, .dropzone.over { border-color: #ff6b81; background: rgba(255,107,129,0.02); color: #ff6b81; }

.breadcrumb { display: flex; align-items: center; gap: 4px; margin-bottom: 16px; flex-wrap: wrap; font-size: 13px; }
.crumb { color: #ff6b81; cursor: pointer; padding: 2px 6px; border-radius: 4px; } .crumb:hover { background: rgba(255,107,129,0.06); }
.sep { color: #ddd; }
.folder-action { margin-left: 8px; padding: 4px 12px; border: 1px solid #eee; border-radius: 12px; background: #fff; font-size: 11px; cursor: pointer; color: #666; }
.folder-action.danger { color: #ef4444; border-color: #fecaca; }
.folder-action:hover { background: #fafafa; }

.file-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.file-card {
  background: #fff; border: 1px solid #eee; border-radius: 14px; padding: 12px; cursor: pointer; transition: .15s;
  display: flex; flex-direction: column; align-items: center; gap: 6px; position: relative;
}
.file-card:hover { border-color: #ff6b81; box-shadow: 0 2px 12px rgba(0,0,0,0.06); transform: translateY(-1px); }
.file-card.folder { background: rgba(255,107,129,0.02); }
.card-icon { width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; font-size: 40px; border-radius: 10px; background: #fafbfc; overflow: hidden; }
.card-icon img { width: 100%; height: 100%; object-fit: cover; }
.card-name { font-size: 12px; font-weight: 500; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.card-meta { font-size: 10px; color: #bbb; }
.card-actions { position: absolute; top: 6px; right: 6px; display: flex; gap: 2px; opacity: 0; transition: .15s; }
.file-card:hover .card-actions { opacity: 1; }
.card-actions button { width: 26px; height: 26px; border: none; border-radius: 50%; background: rgba(0,0,0,0.5); color: #fff; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.card-actions button:hover { background: #ff6b81; }

.empty { text-align: center; padding: 60px; color: #bbb; }
.empty-icon { font-size: 48px; margin-bottom: 10px; }
.hint { font-size: 12px; margin-top: 4px; color: #ddd; }

@media (max-width: 767px) {
  .drive-header { flex-direction: column; align-items: flex-start; gap: 10px; }
  .header-btns { width: 100%; } .btn { flex: 1; justify-content: center; }
  .file-grid { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
}
</style>
