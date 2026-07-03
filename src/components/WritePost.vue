<template>
  <div class="write">
    <div class="write-card">
      <div class="type-switch">
        <button :class="{ active: type === 'moment' }" @click="type = 'moment'">📝 发说说</button>
        <button :class="{ active: type === 'article' }" @click="type = 'article'">📄 写日志</button>
      </div>
      <input v-if="type === 'article'" v-model="title" class="title-input" placeholder="日志标题..." />
      <textarea v-model="content" class="content-input" :placeholder="type === 'moment' ? '分享新鲜事...' : '记录你的想法...'" rows="6"></textarea>
      <!-- Media upload -->
      <div class="media-upload" v-if="mediaList.length < 9">
        <div class="media-preview-list" v-if="mediaList.length">
          <div class="media-preview" v-for="(m, i) in mediaList" :key="i">
            <img v-if="m.type === 'image'" :src="m.url" />
            <video v-else :src="m.url" />
            <button class="remove-media" @click="mediaList.splice(i,1)">✕</button>
          </div>
        </div>
        <div class="upload-btns">
          <label class="upload-label">
            📷 图片
            <input type="file" accept="image/*" @change="e => uploadFile(e, 'image')" hidden />
          </label>
          <label class="upload-label">
            🎬 短视频
            <input type="file" accept="video/*" @change="e => uploadFile(e, 'video')" hidden />
          </label>
        </div>
      </div>
      <div class="write-footer">
        <span class="char-count">{{ content.length }}字</span>
        <el-button type="primary" @click="publish" :loading="publishing" round>发布</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { ElMessage } from 'element-plus'

const router = useRouter()
const authStore = useAuthStore()
const type = ref('moment')
const title = ref('')
const content = ref('')
const mediaList = ref([])
const publishing = ref(false)

async function uploadFile(e, type) {
  const file = e.target.files[0]; if (!file) return
  if (type === 'video') {
    const dur = await getVideoDuration(file)
    if (dur > 10) { ElMessage.warning('视频不能超过10秒'); e.target.value = ''; return }
  }
  const fd = new FormData(); fd.append('file', file)
  try {
    const res = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    mediaList.value.push({ url: res.url, type })
  } catch (e) { ElMessage.error('上传失败') }
  finally { e.target.value = '' }
}

function getVideoDuration(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => { resolve(video.duration) }
    video.onerror = () => resolve(0)
    video.src = URL.createObjectURL(file)
  })
}

async function publish() {
  if (!content.value.trim()) return ElMessage.warning('内容不能为空')
  if (type.value === 'article' && !title.value.trim()) return ElMessage.warning('日志需要标题')
  publishing.value = true
  try {
    const imgUrls = mediaList.value.filter(m => m.type === 'image').map(m => m.url)
    const res = await api.post('/posts', { type: type.value, title: title.value || undefined, content: content.value, images: imgUrls.length ? imgUrls : undefined })
    ElMessage.success(res.data?.message || '发布成功！')
    router.push('/')
  } catch (e) { ElMessage.error(e.response?.data?.error || '发布失败') }
  finally { publishing.value = false }
}
</script>

<style scoped>
.write { max-width: 640px; margin: 0 auto; }
.write-card { background: #fff; border-radius: 20px; padding: 24px; box-shadow: var(--shadow); }
.type-switch { display: flex; gap: 0; margin-bottom: 16px; background: #f5f5f7; border-radius: 12px; padding: 4px; }
.type-switch button { flex: 1; padding: 10px; border: none; border-radius: 10px; background: none; font-size: 14px; cursor: pointer; color: #666; transition: .2s; }
.type-switch button.active { background: #fff; color: var(--qzone-primary); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
.title-input { width: 100%; border: none; font-size: 20px; font-weight: 600; padding: 8px 0; outline: none; margin-bottom: 12px; }
.content-input { width: 100%; border: none; font-size: 15px; line-height: 1.7; resize: none; outline: none; font-family: inherit; }
.media-upload { margin-top: 12px; }
.media-preview-list { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.media-preview { position: relative; width: 80px; height: 80px; border-radius: 10px; overflow: hidden; }
.media-preview img, .media-preview video { width: 100%; height: 100%; object-fit: cover; }
.remove-media { position: absolute; top: 2px; right: 2px; width: 20px; height: 20px; border: none; border-radius: 50%; background: rgba(0,0,0,0.5); color: #fff; font-size: 10px; cursor: pointer; }
.upload-btns { display: flex; gap: 8px; }
.upload-label { display: inline-block; padding: 6px 14px; border: 1px dashed #ddd; border-radius: 8px; font-size: 12px; color: #999; cursor: pointer; transition: .2s; }
.upload-label:hover { border-color: #ff6b81; color: #ff6b81; }
.write-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 20px; padding-top: 16px; border-top: 1px solid #f0f0f0; }
.char-count { font-size: 12px; color: #ccc; }
</style>
