<template>
  <teleport to="body">
    <div class="pm-overlay" v-if="show" @click.self="close">
      <div class="pm-dialog">
        <div class="pm-hd">
          <h3>{{ title }}</h3><button @click="close" class="pm-x">✕</button>
        </div>
        <!-- 🎵 Music -->
        <div v-if="pluginKey === 'music'" class="pm-body">
          <div class="pm-section">
            <h4>📂 我的歌单</h4>
            <div class="playlist-row" v-for="(pl, i) in playlists" :key="i">
              <span :class="{ active: currentPlaylist === i }" @click="currentPlaylist = i">📁 {{ pl.name }} ({{ pl.songs.length }})</span>
              <button @click="playlists.splice(i,1)" class="pm-del">✕</button>
            </div>
            <div class="add-pl" v-if="addingPlaylist">
              <input v-model="newPlName" placeholder="歌单名称" @keyup.enter="addPlaylist" />
              <button @click="addPlaylist">创建</button>
              <button @click="addingPlaylist = false">取消</button>
            </div>
            <button v-else @click="addingPlaylist = true" class="pm-add-btn">+ 新建歌单</button>
          </div>
          <div class="pm-section" v-if="currentPlaylist !== null">
            <h4>🎶 {{ playlists[currentPlaylist]?.name || '默认' }} - 歌曲列表</h4>
            <div class="song-row" v-for="(s, i) in currentSongs" :key="i">
              <span>🎵</span>
              <input v-model="s.title" placeholder="歌名" class="song-inp" />
              <input v-model="s.artist" placeholder="歌手" class="song-inp artist" />
              <button @click="currentSongs.splice(i,1)" class="pm-del">✕</button>
            </div>
            <button @click="currentSongs.push({title:'',artist:''})" class="pm-add-btn">+ 添加歌曲</button>
          </div>
        </div>
        <div class="pm-ft">
          <button @click="close" class="pm-cancel">取消</button>
          <button @click="save" class="pm-save">保存</button>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({ pluginKey: String, userId: Number })
const emit = defineEmits(['close', 'saved'])
const show = ref(true)

const title = computed(() => ({ music: '🎵 音乐管理', photo_wall: '📸 照片墙管理', message_board: '💬 留言板管理' }[props.pluginKey] || '插件管理'))

const playlists = ref([{ name: '默认歌单', songs: [{ title: '晴天', artist: '周杰伦' }, { title: '起风了', artist: '买辣椒也用券' }, { title: '夜曲', artist: '周杰伦' }] }])
const currentPlaylist = ref(0)
const addingPlaylist = ref(false)
const newPlName = ref('')

const currentSongs = computed({
  get: () => playlists.value[currentPlaylist.value]?.songs || [],
  set: (v) => { if (playlists.value[currentPlaylist.value]) playlists.value[currentPlaylist.value].songs = v }
})

function addPlaylist() {
  if (!newPlName.value.trim()) return
  playlists.value.push({ name: newPlName.value.trim(), songs: [] })
  currentPlaylist.value = playlists.value.length - 1
  newPlName.value = ''
  addingPlaylist.value = false
}

function save() {
  localStorage.setItem(`plugin_music_${props.userId}`, JSON.stringify(playlists.value))
  ElMessage.success('已保存')
  emit('saved', playlists.value)
  close()
}

function close() { show.value = false; emit('close') }

// Load saved data
watch(() => props.pluginKey, () => {
  if (props.pluginKey === 'music') {
    const saved = localStorage.getItem(`plugin_music_${props.userId}`)
    if (saved) try { playlists.value = JSON.parse(saved) } catch {}
  }
}, { immediate: true })
</script>

<style scoped>
.pm-overlay { position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; }
.pm-dialog { width: 480px; max-width: 92vw; max-height: 80vh; background: #fff; border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; }
.pm-hd { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid #f0f0f0; }
.pm-hd h3 { font-size: 16px; }
.pm-x { border: none; background: none; font-size: 18px; cursor: pointer; color: #999; }
.pm-body { flex: 1; overflow-y: auto; padding: 16px 22px; }
.pm-section { margin-bottom: 18px; }
.pm-section h4 { font-size: 13px; font-weight: 600; margin-bottom: 8px; color: #555; }
.playlist-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; font-size: 13px; }
.playlist-row span { flex: 1; cursor: pointer; color: #555; }
.playlist-row span.active { color: #ff6b81; font-weight: 600; }
.song-row { display: flex; align-items: center; gap: 6px; padding: 4px 0; }
.song-inp { flex: 1; padding: 6px 8px; border: 1px solid #eee; border-radius: 6px; font-size: 12px; outline: none; }
.song-inp:focus { border-color: #ff6b81; }
.song-inp.artist { flex: 0.6; }
.pm-del { border: none; background: none; color: #ddd; cursor: pointer; font-size: 12px; }
.pm-del:hover { color: #ef4444; }
.pm-add-btn { border: 1px dashed #ddd; background: none; color: #999; font-size: 12px; padding: 6px 12px; border-radius: 8px; cursor: pointer; width: 100%; text-align: center; margin-top: 4px; }
.pm-add-btn:hover { border-color: #ff6b81; color: #ff6b81; }
.add-pl { display: flex; gap: 6px; margin-top: 6px; }
.add-pl input { flex: 1; padding: 6px 10px; border: 1px solid #eee; border-radius: 8px; font-size: 12px; outline: none; }
.add-pl button { padding: 4px 12px; border: none; border-radius: 8px; font-size: 12px; cursor: pointer; background: #ff6b81; color: #fff; }
.pm-ft { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 22px; border-top: 1px solid #f0f0f0; }
.pm-cancel { padding: 7px 20px; border: 1px solid #ddd; border-radius: 8px; background: #fff; font-size: 13px; cursor: pointer; }
.pm-save { padding: 7px 24px; border: none; border-radius: 8px; background: #ff6b81; color: #fff; font-size: 13px; cursor: pointer; }
</style>
