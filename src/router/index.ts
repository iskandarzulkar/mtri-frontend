import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import MemberList from '../views/MemberList.vue'
import MemberMap from '../views/MemberMap.vue'
import DuesList from '../views/DuesList.vue'

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard
  },
  {
    path: '/members',
    name: 'Members',
    component: MemberList
  },
  {
    path: '/map',
    name: 'Map',
    component: MemberMap
  },
  {
    path: '/dues',
    name: 'Dues',
    component: DuesList
  }
]

const router = createRouter({
  history: createWebHistory('/'),
  routes
})

export default router