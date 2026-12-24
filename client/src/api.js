import axios from 'axios';

const api = axios.create({ baseURL: '/api' });


api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});


api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLoginCall = err.config?.url?.startsWith('/auth/login');
    if (err.response?.status === 401 && !isLoginCall && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.location.href = '/login?expired=1';
    }
    return Promise.reject(err);
  }
);


export const errMsg = (err) =>
  err.response?.data?.message ||
  (err.request ? 'Cannot reach the server. Is it running?' : 'Something went wrong. Try again.');



export async function openFile(appId, file) {
  const res = await api.get(`/applications/${appId}/files/${file.stored}`, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  if (!window.open(url, '_blank')) {
    
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export default api;