import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/record'
  },
  {
    path: '/record',
    name: 'Record',
    component: () => import('../views/Record.vue'),
    meta: { title: '记账' }
  },
  {
    path: '/transactions',
    name: 'Transactions',
    component: () => import('../views/Transactions.vue'),
    meta: { title: '流水' }
  },
  {
    path: '/edit-record/:id',
    name: 'EditRecord',
    component: () => import('../views/EditRecord.vue'),
    meta: { title: '编辑记录' }
  },
  {
    path: '/statistics',
    name: 'Statistics',
    component: () => import('../views/Statistics.vue'),
    meta: { title: '统计' }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/Settings.vue'),
    meta: { title: '设置' }
  },
  {
    path: '/categories',
    name: 'Categories',
    component: () => import('../views/Categories.vue'),
    meta: { title: '分类管理' }
  },
  {
    path: '/categories/add',
    name: 'CategoriesAdd',
    component: () => import('../views/CategoriesForm.vue'),
    meta: { title: '添加分类' }
  },
  {
    path: '/categories/edit',
    name: 'CategoriesEdit',
    component: () => import('../views/CategoriesForm.vue'),
    meta: { title: '编辑分类' }
  },
  {
    path: '/accounts',
    name: 'Accounts',
    component: () => import('../views/Accounts.vue'),
    meta: { title: '账户管理' }
  },
  {
    path: '/accounts/add',
    name: 'AccountsAdd',
    component: () => import('../views/AccountsForm.vue'),
    meta: { title: '添加账户' }
  },
  {
    path: '/accounts/edit',
    name: 'AccountsEdit',
    component: () => import('../views/AccountsForm.vue'),
    meta: { title: '编辑账户' }
  },
  {
    path: '/installments',
    name: 'Installments',
    component: () => import('../views/Installments.vue'),
    meta: { title: '分期管理' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// 移除路由守卫，不再需要认证检查
// 安卓应用使用系统应用锁保护

// 全局导航守卫：弹窗打开时阻止意外跳转 + 导航锁拦截
const formPages = ['/accounts/add', '/accounts/edit', '/categories/add', '/categories/edit']
router.beforeEach((to, from) => {
  if (window.__navLocked) {
    if (formPages.includes(to.path)) {
      return true
    }
    return false
  }
  if (window.__modalOpen) {
    return false
  }
  const openOverlay = document.querySelector('.modal-overlay, .picker-overlay, .delete-confirm-overlay')
  if (openOverlay) {
    // 允许从记账/编辑页分类弹窗跳转到分类管理
    if ((from.path === '/record' || from.path.startsWith('/edit-record/')) && to.path === '/categories') {
      return
    }
    return false
  }
})

export default router
