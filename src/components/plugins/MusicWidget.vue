<template>
  <div class="music-card">
    <div class="music-header">
      <span class="music-title">🎵 音乐</span>
      <div class="header-right">
        <button class="mode-btn" @click="cycleMode">{{ modeLabel }}</button>
        <button class="manage-btn" @click="showPlaylist = true" title="管理歌单">⚙️</button>
      </div>
    </div>

    <!-- 播放区 -->
    <div class="player" v-if="current">
      <!-- 圆形唱片 -->
      <div class="disc" :class="{ spinning: isPlaying }" @click="togglePlay">
        <span class="disc-icon">{{ isPlaying ? '⏸' : '▶' }}</span>
      </div>
      <!-- 歌名 -->
      <div class="track-info" @click="showPlaylist = true">
        <div class="track-title">{{ current.title }}</div>
        <div class="track-artist">{{ current.artist }}</div>
      </div>
      <!-- 控制栏 -->
      <div class="controls">
        <button @click="prevSong">⏮</button>
        <button @click="togglePlay" class="btn-play">{{ isPlaying ? '⏸' : '▶' }}</button>
        <button @click="nextSong">⏭</button>
      </div>
    </div>
    <div class="no-song" v-else @click="showPlaylist = true">
      <div class="disc empty">♫</div>
      <div class="track-info"><div class="track-title">点击添加歌曲</div></div>
    </div>

    <!-- 歌单管理弹窗 -->
    <Teleport to="body">
      <div class="playlist-overlay" v-if="showPlaylist" @click.self="closePlaylist">
        <div class="playlist-modal">
          <div class="pl-header">
            <h3>🎵 我的歌单</h3>
            <button @click="closePlaylist">✕</button>
          </div>

          <!-- 手动添加 -->
          <div class="add-section">
            <div class="add-form">
              <input v-model="newTitle" placeholder="歌名" />
              <input v-model="newArtist" placeholder="歌手" />
              <input v-model="newUrl" placeholder="音频URL (可选)" />
              <button @click="addSong" :disabled="!newTitle.trim()">+</button>
            </div>
            <div class="upload-row">
              <input ref="fileInput" type="file" accept="audio/*" @change="onFileUpload" hidden />
              <button @click="$refs.fileInput.click()" class="upload-btn">🎵 上传单曲</button>
              <span class="upload-hint" v-if="uploading">上传中...</span>
              <span class="upload-hint" v-else>mp3/wav/ogg/flac</span>
            </div>
          </div>

          <!-- 歌单列表（可拖拽排序） -->
          <div class="pl-list">
            <div
              v-for="(s, i) in songs" :key="i"
              class="pl-item"
              :class="{ active: i === currentIndex }"
              draggable="true"
              @dragstart="dragIdx = i"
              @dragover.prevent="dragOverIdx = i"
              @dragend="onDragEnd"
            >
              <span class="pl-drag">⋮⋮</span>
              <span class="pl-num">{{ i + 1 }}</span>
              <div class="pl-info" @click="playIndex(i)">
                <div class="pl-song">{{ s.title }}</div>
                <div class="pl-artist">{{ s.artist }}</div>
              </div>
              <button class="pl-play" @click="playIndex(i)">{{ i === currentIndex && isPlaying ? '⏸' : '▶️' }}</button>
              <button class="pl-remove" @click="removeSong(i)">🗑</button>
            </div>
            <div class="pl-empty" v-if="!songs.length">
              还没有歌曲，上传或手动添加吧 🎶
            </div>
          </div>

          <!-- 播放模式 -->
          <div class="pl-modes">
            <span>播放：</span>
            <button :class="{ on: playMode === 'sequential' }" @click="playMode = 'sequential'">顺序</button>
            <button :class="{ on: playMode === 'shuffle' }" @click="playMode = 'shuffle'">随机</button>
            <button :class="{ on: playMode === 'loop' }" @click="playMode = 'loop'">循环</button>
          </div>

          <div class="pl-footer">
            <span>{{ songs.length }} 首歌</span>
            <small>{{ syncStatus }}</small>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../../utils/api'

const props = defineProps({ userId: Number })

const songs = ref([])
const currentIndex = ref(-1)
const isPlaying = ref(false)
const showPlaylist = ref(false)
const syncStatus = ref('')
const newTitle = ref('')
const newArtist = ref('')
const newUrl = ref('')
const addTab = ref('upload')
const uploading = ref(false)
const fileInput = ref(null)
const playMode = ref('sequential') // sequential | shuffle | loop

const modeIcon = computed(() => {
  return playMode.value === 'sequential' ? '🔁' : playMode.value === 'shuffle' ? '🔀' : '🔂'
})
const modeLabel = computed(() => {
  return playMode.value === 'sequential' ? '顺序' : playMode.value === 'shuffle' ? '随机' : '循环'
})

const defaultSongs = []

const current = computed(() => currentIndex.value >= 0 ? songs.value[currentIndex.value] : null)

let audio = null

function initAudio() {
  if (!audio) {
    audio = new Audio()
    audio.addEventListener('ended', onSongEnd)
    audio.addEventListener('pause', () => { isPlaying.value = false })
    audio.addEventListener('play', () => { isPlaying.value = true })
    audio.addEventListener('error', () => { isPlaying.value = false })
  }
}

function onSongEnd() {
  if (playMode.value === 'loop') {
    // 单曲循环
    if (audio && current.value?.url) {
      audio.currentTime = 0
      audio.play().catch(() => {})
    }
  } else {
    nextSong()
  }
}

async function loadSongs() {
  try {
    const data = await api.get(`/plugins/user/${props.userId}/data/music`)
    if (data && data.songs && data.songs.length) {
      songs.value = data.songs
      syncStatus.value = '☁️ 已同步'
      return
    }
  } catch {}
  try {
    const saved = localStorage.getItem(`plugin_music_${props.userId}`)
    if (saved) {
      const pls = JSON.parse(saved)
      if (pls[0]?.songs?.length) {
        songs.value = pls[0].songs
        syncStatus.value = '💾 本地'
        return
      }
    }
  } catch {}
  songs.value = [...defaultSongs]
  syncStatus.value = ''
}

async function saveSongs() {
  try {
    localStorage.setItem(`plugin_music_${props.userId}`, JSON.stringify([{ songs: songs.value }]))
  } catch {}
  try {
    await api.put(`/plugins/user/${props.userId}/data/music`, { data: { songs: songs.value } })
    syncStatus.value = '☁️ 已同步'
  } catch {
    syncStatus.value = '💾 仅本地'
  }
}

function playIndex(i) {
  if (!songs.value[i]) return
  initAudio()
  const song = songs.value[i]
  currentIndex.value = i
  if (!song.url) {
    isPlaying.value = false
    if (audio) { audio.pause(); audio.src = '' }
    return
  }
  if (audio.src !== song.url) {
    audio.src = song.url
  }
  audio.play().catch(() => {})
}

function togglePlay() {
  if (!current.value) return
  if (!current.value.url) return
  initAudio()
  if (isPlaying.value) {
    audio.pause()
  } else {
    if (!audio.src || audio.src !== current.value.url) {
      audio.src = current.value.url
    }
    audio.play().catch(() => {})
  }
}

function nextSong() {
  if (songs.value.length === 0) return
  if (playMode.value === 'shuffle') {
    // 随机一首（避免重复）
    const pool = songs.value.filter((_, i) => i !== currentIndex.value || songs.value.length === 1)
    const idx = songs.value.indexOf(pool[Math.floor(Math.random() * pool.length)])
    playIndex(idx)
    return
  }
  // 顺序：下一首，到末尾回开头
  const next = (currentIndex.value + 1) % songs.value.length
  playIndex(next)
}

function prevSong() {
  if (songs.value.length === 0) return
  const prev = (currentIndex.value - 1 + songs.value.length) % songs.value.length
  playIndex(prev)
}

function cycleMode() {
  const modes = ['sequential', 'shuffle', 'loop']
  const idx = modes.indexOf(playMode.value)
  playMode.value = modes[(idx + 1) % modes.length]
}

// 拖拽排序
const dragIdx = ref(-1)
const dragOverIdx = ref(-1)
function onDragEnd() {
  if (dragIdx.value >= 0 && dragOverIdx.value >= 0 && dragIdx.value !== dragOverIdx.value) {
    const arr = songs.value
    const [moved] = arr.splice(dragIdx.value, 1)
    arr.splice(dragOverIdx.value, 0, moved)
    if (currentIndex.value === dragIdx.value) currentIndex.value = dragOverIdx.value
    else if (currentIndex.value > dragIdx.value && currentIndex.value <= dragOverIdx.value) currentIndex.value--
    else if (currentIndex.value < dragIdx.value && currentIndex.value >= dragOverIdx.value) currentIndex.value++
    saveSongs()
  }
  dragIdx.value = -1; dragOverIdx.value = -1
}

function addSong() {
  if (!newTitle.value.trim()) return
  songs.value.push({
    title: newTitle.value.trim(),
    artist: newArtist.value.trim() || '未知歌手',
    url: newUrl.value.trim()
  })
  newTitle.value = ''
  newArtist.value = ''
  newUrl.value = ''
  saveSongs()
}

async function onFileUpload(e) {
  const file = e.target.files[0]
  if (!file) return
  uploading.value = true
  try {
    const fd = new FormData()
    fd.append('file', file)
    const res = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    // 用文件名作为歌名
    const name = file.name.replace(/\.[^.]+$/, '')
    songs.value.push({ title: name, artist: '未知歌手', url: res.url })
    saveSongs()
    ElMessage.success('上传成功')
  } catch (err) {
    ElMessage.error('上传失败')
  }
  uploading.value = false
  if (fileInput.value) fileInput.value.value = ''
}

function removeSong(i) {
  if (i === currentIndex.value) {
    if (audio) { audio.pause(); audio.src = '' }
    isPlaying.value = false
    currentIndex.value = -1
  } else if (i < currentIndex.value) {
    currentIndex.value--
  }
  songs.value.splice(i, 1)
  saveSongs()
}

function closePlaylist() {
  showPlaylist.value = false
}

let saveTimer = null
watch(songs, () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveSongs, 1000)
}, { deep: true })

onMounted(loadSongs)
onUnmounted(() => {
  if (audio) { audio.pause(); audio.src = ''; audio = null }
  clearTimeout(saveTimer)
})
</script>

<style scoped>
.music-card { background: linear-gradient(135deg, #fafafa, #fff); border-radius: 14px; padding: 12px; box-shadow: var(--shadow); aspect-ratio: 1; display: flex; flex-direction: column; }
.music-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px; flex-shrink: 0; }
.music-title { font-size: 12px; font-weight: 600; }
.header-right { display: flex; align-items: center; gap: 4px; }
.mode-btn { border: none; background: none; font-size: 10px; cursor: pointer; color: #999; padding: 2px 6px; border-radius: 8px; }
.mode-btn:hover { color: #ff6b81; background: rgba(255,107,129,0.06); }
.manage-btn { border: none; background: none; color: #bbb; font-size: 12px; cursor: pointer; padding: 1px 4px; border-radius: 4px; }
.manage-btn:hover { color: #ff6b81; background: rgba(255,107,129,0.08); }

/* 播放区 */
.player { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; }

/* 圆形唱片 */
.disc {
  width: 64px; height: 64px; border-radius: 50%;
  background: linear-gradient(135deg, #2d2d3f, #1a1a2e);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: .2s; position: relative;
}
.disc::after { content: ''; position: absolute; width: 14px; height: 14px; border-radius: 50%; background: #fff; opacity: .3; }
.disc:hover { transform: scale(1.05); }
.disc.spinning { animation: spin 3s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.disc.empty { cursor: default; }
.disc-icon { font-size: 22px; z-index: 1; }
.disc .disc-icon { color: #fff; }

/* 歌名 */
.track-info { text-align: center; cursor: pointer; }
.track-title { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100px; margin: 0 auto; }
.track-artist { font-size: 10px; color: #999; margin-top: 1px; }

/* 控制栏 */
.controls { display: flex; align-items: center; justify-content: center; gap: 8px; }
.controls button { border: none; background: none; color: #888; cursor: pointer; font-size: 14px; padding: 2px; transition: .15s; }
.controls button:hover { color: #333; }
.controls .btn-play { font-size: 20px; color: #ff6b81; }
.controls .btn-play:hover { color: #ff4471; transform: scale(1.1); }

.no-song { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 0; cursor: pointer; flex: 1; justify-content: center; }
.no-song .disc { cursor: pointer; }

/* 弹窗 */
.playlist-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000; display: flex; align-items: center; justify-content: center; }
.playlist-modal { background: #fff; border-radius: 18px; width: 440px; max-width: 94vw; max-height: 82vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,0.2); }
.pl-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #f0f0f0; }
.pl-header h3 { margin: 0; font-size: 16px; }
.pl-header button { border: none; background: none; font-size: 18px; cursor: pointer; color: #999; padding: 4px; }
.pl-header button:hover { color: #333; }

/* 添加区域 */
.add-section { padding: 12px 16px; border-bottom: 1px solid #f5f5f5; display: flex; flex-direction: column; gap: 8px; }
.add-form { display: flex; gap: 4px; flex-wrap: wrap; }
.add-form input { flex: 1; min-width: 60px; padding: 6px 10px; border: 1px solid #eee; border-radius: 10px; font-size: 12px; outline: none; }
.add-form input:focus { border-color: #ff6b81; }
.add-form button { padding: 6px 14px; border: none; border-radius: 10px; background: #ff6b81; color: #fff; font-size: 12px; cursor: pointer; }
.add-form button:disabled { opacity: 0.5; }
.upload-row { display: flex; align-items: center; gap: 8px; }
.upload-btn { padding: 8px 16px; border: 1px dashed #ddd; border-radius: 10px; background: #fafafa; cursor: pointer; font-size: 12px; }
.upload-btn:hover { border-color: #ff6b81; color: #ff6b81; }
.upload-hint { font-size: 10px; color: #ccc; }

/* 歌单 */
.pl-list { flex: 1; overflow-y: auto; padding: 8px 16px; }
.pl-item { display: flex; align-items: center; gap: 8px; padding: 8px 4px; border-radius: 10px; }
.pl-item.active { background: rgba(255,107,129,0.06); }
.pl-item:hover { background: #fafafa; }
.pl-num { font-size: 11px; color: #ccc; width: 20px; text-align: center; }
.pl-drag { font-size: 10px; color: #ddd; cursor: grab; padding: 0 2px; user-select: none; }
.pl-drag:active { cursor: grabbing; color: #ff6b81; }
.pl-info { flex: 1; cursor: pointer; min-width: 0; }
.pl-song { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-artist { font-size: 10px; color: #999; }
.pl-dur { font-size: 10px; }
.pl-play, .pl-remove { border: none; background: none; cursor: pointer; padding: 4px; font-size: 13px; border-radius: 6px; }
.pl-play:hover { background: #f0f0f0; }
.pl-remove:hover { background: #fee; }
.pl-empty { text-align: center; padding: 30px; color: #ccc; font-size: 13px; }

/* 播放模式 */
.pl-modes { display: flex; align-items: center; gap: 4px; padding: 10px 20px; border-top: 1px solid #f5f5f5; font-size: 11px; color: #999; }
.pl-modes button { border: 1px solid #eee; background: #fff; padding: 4px 10px; border-radius: 12px; cursor: pointer; font-size: 11px; }
.pl-modes button.on { border-color: #ff6b81; color: #ff6b81; background: rgba(255,107,129,0.06); }

.pl-footer { display: flex; justify-content: space-between; padding: 10px 20px; border-top: 1px solid #f0f0f0; font-size: 11px; color: #bbb; }

@media (max-width: 767px) {
  .playlist-modal { width: 100%; max-width: 100%; border-radius: 18px 18px 0 0; position: fixed; bottom: 0; max-height: 70vh; }
}
</style>
