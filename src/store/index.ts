import { createStore } from 'vuex'
import axios from 'axios'

const API_URL = 'http://localhost:8080/api'
const USE_MOCK_DATA = false

// Mock data untuk development
const MOCK_MEMBERS = [
  {
    _id: '1',
    name: 'Budi Santoso',
    chapter: 'Jakarta',
    phone: '081234567890',
    email: 'budi@example.com',
    location: {
      type: 'Point',
      coordinates: [106.8456, -6.2088]
    },
    joinDate: new Date('2020-01-15')
  },
  {
    _id: '2',
    name: 'Ani Wijaya',
    chapter: 'Bandung',
    phone: '081234567891',
    email: 'ani@example.com',
    location: {
      type: 'Point',
      coordinates: [107.6191, -6.9175]
    },
    joinDate: new Date('2020-02-20')
  },
  {
    _id: '3',
    name: 'Citra Dewi',
    chapter: 'Surabaya',
    phone: '081234567892',
    email: 'citra@example.com',
    location: {
      type: 'Point',
      coordinates: [112.7508, -7.2575]
    },
    joinDate: new Date('2020-03-10')
  }
]

const MOCK_DUES = [
  {
    _id: '1',
    memberId: '1',
    amount: 100000,
    date: new Date('2023-01-10'),
    status: 'paid'
  },
  {
    _id: '2',
    memberId: '2',
    amount: 100000,
    date: new Date('2023-01-15'),
    status: 'paid'
  },
  {
    _id: '3',
    memberId: '3',
    amount: 100000,
    date: new Date('2023-01-20'),
    status: 'paid'
  }
]

interface Member {
  _id: string;
  name: string;
  chapter: string;
  phone: string;
  email: string;
  location: {
    type: string;
    coordinates: [number, number];
  };
  joinDate: Date;
}

interface Due {
  _id: string;
  memberId: string;
  amount: number;
  period: string;
  paymentDate: Date;
  status: string;
}

interface State {
  members: Member[];
  nearbyMembers: Member[];
  dues: Due[];
  loading: boolean;
  error: string | null;
  userLocation: { latitude: number; longitude: number } | null;
}

export default createStore<State>({
  state: {
    members: [],
    nearbyMembers: [],
    dues: [],
    loading: false,
    error: null,
    userLocation: null
  },
  mutations: {
    SET_MEMBERS(state, members: Member[]) {
      state.members = members
    },
    SET_NEARBY_MEMBERS(state, members: Member[] | null) {
      state.nearbyMembers = Array.isArray(members) ? members : []
    },
    SET_DUES(state, dues: Due[]) {
      state.dues = dues
    },
    SET_LOADING(state, loading: boolean) {
      state.loading = loading
    },
    SET_ERROR(state, error: string | null) {
      state.error = error
    },
    SET_USER_LOCATION(state, location: { latitude: number; longitude: number } | null) {
      state.userLocation = location
    }
  },
  actions: {
    async fetchMembers({ commit }) {
      commit('SET_LOADING', true)
      try {
        if (USE_MOCK_DATA) {
          commit('SET_MEMBERS', MOCK_MEMBERS)
        } else {
          const response = await axios.get(`${API_URL}/members`)
          commit('SET_MEMBERS', response.data)
        }
      } catch (error: any) {
        commit('SET_ERROR', error.message)
      } finally {
        commit('SET_LOADING', false)
      }
    },
    async fetchNearbyMembers({ commit, state }, { longitude, latitude, distance }: { longitude: number; latitude: number; distance: number }) {
      commit('SET_LOADING', true)
      try {
        if (USE_MOCK_DATA) {
          // Fungsi untuk menghitung jarak antara dua titik koordinat
          const calculateDistance = (lon1: number, lat1: number, lon2: number, lat2: number) => {
            const R = 6371; // Radius bumi dalam km
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = 
              Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
              Math.sin(dLon/2) * Math.sin(dLon/2); 
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
            return R * c; // Jarak dalam km
          };
          
          // Filter anggota berdasarkan jarak
          const nearbyMembers = MOCK_MEMBERS.filter(member => {
            const memberLon = member.location.coordinates[0];
            const memberLat = member.location.coordinates[1];
            const dist = calculateDistance(longitude, latitude, memberLon, memberLat);
            return dist <= distance;
          });
          
          commit('SET_NEARBY_MEMBERS', nearbyMembers);
        } else {
          const response = await axios.get(`${API_URL}/members/nearby`, {
            params: { longitude, latitude, distance }
          })
          commit('SET_NEARBY_MEMBERS', response.data)
        }
      } catch (error: any) {
        commit('SET_ERROR', error.message)
      } finally {
        commit('SET_LOADING', false)
      }
    },
    async fetchDues({ commit }) {
      commit('SET_LOADING', true)
      try {
        if (USE_MOCK_DATA) {
          commit('SET_DUES', MOCK_DUES)
        } else {
          const response = await axios.get(`${API_URL}/dues`)
          commit('SET_DUES', response.data)
        }
      } catch (error: any) {
        commit('SET_ERROR', error.message)
      } finally {
        commit('SET_LOADING', false)
      }
    },
    setUserLocation({ commit }, location: { latitude: number; longitude: number } | null) {
      commit('SET_USER_LOCATION', location)
    }
  },
  getters: {
    membersByChapter: (state) => {
      const chapters: Record<string, Member[]> = {}
      state.members.forEach(member => {
        if (!chapters[member.chapter]) {
          chapters[member.chapter] = []
        }
        chapters[member.chapter].push(member)
      })
      return chapters
    },
    totalMembers: (state) => state.members.length,
    totalDues: (state) => {
      return state.dues.reduce((total, due) => total + due.amount, 0)
    }
  }
})