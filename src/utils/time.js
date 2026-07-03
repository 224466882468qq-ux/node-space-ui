/**
 * 格式化发布时间（相对时间 + 绝对时间）
 * @param {string|Date} t - ISO 时间字符串或 Date 对象
 * @returns {string}
 */
export function formatRelativeTime(t) {
  if (!t) return ''
  const d = new Date(t)
  const now = new Date()
  const diff = now - d
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
    String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

/**
 * 格式化日期（完整中文格式）
 * @param {string|Date} t
 * @returns {string}
 */
export function formatFullDate(t) {
  if (!t) return ''
  const d = new Date(t)
  return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
    String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

/**
 * 格式化简短日期（月日）
 * @param {string|Date} t
 * @returns {string}
 */
export function formatShortDate(t) {
  if (!t) return ''
  const d = new Date(t)
  return (d.getMonth() + 1) + '月' + d.getDate() + '日'
}

/**
 * 格式化聊天时间（今天显示时分，昨天显示昨天，更早显示月日）
 * @param {string|Date} t
 * @returns {string}
 */
export function formatChatTime(t) {
  if (!t) return ''
  const d = new Date(t)
  const now = new Date()
  const diff = now - d
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (d >= today) {
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
  }
  const yesterday = new Date(today - 86400000)
  if (d >= yesterday) return '昨天'
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
    String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}
