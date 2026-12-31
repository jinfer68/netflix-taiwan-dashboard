import { toggleFollow, useFollow } from '../data/follow'

/** 追蹤／取消追蹤一部片；small 只放星號（列表用），名稱仍給報讀軟體 */
export function FollowButton({ id, name, small }: { id: string; name: string; small?: boolean }) {
  const on = useFollow().includes(id)
  return (
    <button type="button" className={`follow${on ? ' on' : ''}${small ? ' small-star' : ''}`} aria-pressed={on} aria-label={`${on ? '取消追蹤' : '追蹤'}${name}`}
      title={on ? '取消追蹤' : '追蹤'} onClick={() => toggleFollow(id)}>{on ? '★' : '☆'}{!small && (on ? ' 追蹤中' : ' 追蹤')}</button>
  )
}
