<template>
  <div class="settings">
    <h2>个人设置</h2>

    <!-- 个人信息卡：头像 + 昵称 + 个性签名 -->
    <div class="settings-card profile-card">
      <div class="profile-avatar" @click="$refs.avInput.click()">
        <img v-if="form.avatar" :src="form.avatar" />
        <span v-else>{{ authStore.userName[0] }}</span>
        <div class="avatar-overlay">📷</div>
        <input ref="avInput" type="file" accept="image/*" @change="uploadAvatar" hidden />
      </div>
      <div class="profile-form">
        <el-input v-model="form.nickname" placeholder="你的昵称" maxlength="20" class="nick-input" />
        <el-input v-model="form.bio" placeholder="写一句话介绍自己..." maxlength="100" class="bio-input" />
      </div>
    </div>

    <!-- 封面 -->
    <div class="settings-card">
      <div class="card-label">空间封面</div>
      <div class="cover-preview" :style="form.cover ? `background-image:url(${form.cover})` : ''" @click="$refs.cvInput.click()">
        <span class="cover-hint" v-if="!form.cover">点击更换封面</span>
        <input ref="cvInput" type="file" accept="image/*" @change="uploadCover" hidden />
      </div>
    </div>

    <!-- 背景 -->
    <div class="settings-card">
      <div class="card-label">空间背景</div>
      <div class="wallpaper-preview" :style="form.wallpaper ? `background-image:url(${form.wallpaper})` : ''" @click="$refs.wpInput.click()">
        <span class="cover-hint" v-if="!form.wallpaper">点击更换背景</span>
        <input ref="wpInput" type="file" accept="image/*" @change="uploadWallpaper" hidden />
      </div>
      <div class="opacity-row" v-if="form.wallpaper">
        <span class="opacity-label">透明度 {{ form.wallpaperOpacity }}%</span>
        <input type="range" v-model.number="form.wallpaperOpacity" min="10" max="95" class="opacity-slider" />
      </div>
    </div>

    <el-button type="primary" @click="save" :loading="saving" class="save-btn">保存设置</el-button>
    <el-button @click="handleLogout" class="logout-btn">退出登录</el-button>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { ElMessage } from 'element-plus'

const router = useRouter()
const authStore = useAuthStore()
const saving = ref(false)
const form = reactive({ nickname: '', bio: '', avatar: '', cover: '', wallpaper: '', wallpaperOpacity: 75 })

onMounted(async () => {
  try {
    const me = await api.get('/auth/me')
    Object.assign(form, { nickname: me.nickname || '', bio: me.bio || '', avatar: me.avatar || '', cover: me.cover || '', wallpaper: me.wallpaper || '', wallpaperOpacity: me.wallpaper_opacity ?? 75 })
  } catch { ElMessage.error('加载失败，请刷新重试') }
})

async function uploadFile(file, field) {
  const fd = new FormData(); fd.append('file', file)
  const res = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
  form[field] = res.url
  // 即时更新 authStore，防止页面切换丢失
  if (field === 'wallpaper' || field === 'avatar' || field === 'cover') {
    authStore.updateUser({ [field]: res.url })
  }
}

async function uploadAvatar(e) { const f = e.target.files[0]; if (f) await uploadFile(f, 'avatar') }
async function uploadCover(e) { const f = e.target.files[0]; if (f) await uploadFile(f, 'cover') }
async function uploadWallpaper(e) { const f = e.target.files[0]; if (f) await uploadFile(f, 'wallpaper') }

async function save() {
  if (!form.nickname.trim()) return ElMessage.warning('昵称不能为空')
  saving.value = true
  try {
    await api.put('/users/profile', { nickname: form.nickname, bio: form.bio, avatar: form.avatar, cover: form.cover, wallpaper: form.wallpaper, wallpaperOpacity: form.wallpaperOpacity })
    // 强制全量更新 authStore + localStorage，确保背景不丢失
    authStore.updateUser({ nickname: form.nickname, bio: form.bio, avatar: form.avatar, cover: form.cover, wallpaper: form.wallpaper, wallpaper_opacity: form.wallpaperOpacity })
    ElMessage.success('保存成功')
  } catch (e) { console.error('save:', e); ElMessage.error('保存失败') }
  finally { saving.value = false }
}

function handleLogout() {
  authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.settings { max-width: 520px; margin: 0 auto; }
.settings h2 { font-size: 24px; margin-bottom: 20px; }
.settings-card { background: #fff; border-radius: 20px; padding: 24px; box-shadow: var(--shadow); margin-bottom: 16px; }
.card-label { font-size: 13px; font-weight: 600; color: #666; margin-bottom: 10px; }

/* 个人信息卡 */
.profile-card { display: flex; gap: 20px; align-items: center; }
.profile-avatar {
  width: 80px; height: 80px; border-radius: 50%; overflow: hidden; flex-shrink: 0; cursor: pointer; position: relative;
  background: linear-gradient(135deg, #ff6b81, #ffd93d); display: flex; align-items: center; justify-content: center;
  font-size: 30px; color: #fff; font-weight: 700;
}
.profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
.avatar-overlay {
  position: absolute; inset: 0; border-radius: 50%; background: rgba(0,0,0,0.35);
  display: flex; align-items: center; justify-content: center; font-size: 22px; opacity: 0; transition: .2s;
}
.profile-avatar:hover .avatar-overlay { opacity: 1; }
.profile-form { flex: 1; display: flex; flex-direction: column; gap: 10px; }
.nick-input :deep(.el-input__inner) { font-size: 18px; font-weight: 600; border: none; padding: 0; height: 32px; }
.bio-input :deep(.el-input__inner) { font-size: 14px; color: #999; border: none; padding: 0; height: 28px; }

/* 封面 + 背景 */
.cover-preview {
  height: 120px; border-radius: 12px; cursor: pointer; position: relative;
  background: linear-gradient(135deg, #ff6b81, #ffd93d, #6bc5ff); background-size: cover; background-position: center;
  display: flex; align-items: center; justify-content: center;
}
.cover-preview:hover { opacity: .9; }
.cover-hint { color: rgba(255,255,255,0.7); font-size: 13px; }
.wallpaper-preview {
  height: 90px; border-radius: 12px; cursor: pointer; position: relative;
  background: linear-gradient(135deg, #fce4ec, #e8eaf6, #e0f7fa); background-size: cover; background-position: center;
  display: flex; align-items: center; justify-content: center;
}
.wallpaper-preview:hover { opacity: .9; }
.opacity-row { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
.opacity-label { font-size: 12px; color: #999; min-width: 80px; }
.opacity-slider { flex: 1; height: 4px; -webkit-appearance: none; background: #eee; border-radius: 2px; outline: none; }
.opacity-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #ff6b81; cursor: pointer; }

.save-btn { width: 100%; height: 44px; border-radius: 14px; background: var(--qzone-primary); border-color: var(--qzone-primary); }
.logout-btn { width: 100%; height: 44px; border-radius: 14px; margin-top: 8px; }
</style>
