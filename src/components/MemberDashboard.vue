<template>
  <div class="member-dashboard">
    <h1>Member Dashboard</h1>
    <div v-if="loading">Loading...</div>
    <div v-else>
      <h2>Members</h2>
      <ul>
        <li v-for="member in members" :key="member.id">
          <h3>{{ member.name }}</h3>
          <p>Location: {{ member.location }}</p>
          <p>GPS Coordinates: {{ member.gpsCoordinates }}</p>
          <p>Contributions: {{ member.contributions }}</p>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue';
import axios from 'axios';

export default {
  name: 'MemberDashboard',
  setup() {
    const members = ref([]);
    const loading = ref(true);

    const fetchMembers = async () => {
      try {
        const response = await axios.get('/api/members');
        members.value = response.data;
      } catch (error) {
        console.error('Error fetching members:', error);
      } finally {
        loading.value = false;
      }
    };

    onMounted(fetchMembers);

    return {
      members,
      loading,
    };
  },
};
</script>

<style scoped>
.member-dashboard {
  padding: 20px;
}
.member-dashboard h1 {
  font-size: 2em;
}
.member-dashboard h2 {
  margin-top: 20px;
}
.member-dashboard ul {
  list-style-type: none;
  padding: 0;
}
.member-dashboard li {
  margin-bottom: 15px;
  border: 1px solid #ccc;
  padding: 10px;
  border-radius: 5px;
}
</style>