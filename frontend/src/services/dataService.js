import api from "../api";
import { AppConfig as C } from "../config";

// Central HTTP layer wrapping the Express API. Each method returns data or throws;
// callers surface errors via toasts.
export const DataService = {
  async getMiembros(params = {}) {
    const { data } = await api.get(C.api.miembros, { params });
    return data;
  },
  async getMedallas() {
    const { data } = await api.get(C.api.medallas);
    return data;
  },
  async getMemberMedals(id) {
    const { data } = await api.get(`${C.api.miembros}/${id}/medallas`);
    return data;
  },
  async login(payload) {
    const { data } = await api.post(C.api.login, payload);
    return data;
  },
  async awardMedal(payload) {
    const { data } = await api.post(C.api.otorgar, payload);
    return data;
  },
  async updateMotivo(logroId, motivo) {
    const { data } = await api.put(`${C.api.logros}/${logroId}/motivo`, { motivo });
    return data;
  },
  async retireMedal(logroId) {
    const { data } = await api.delete(`${C.api.logros}/${logroId}`);
    return data;
  },
  async updateMember(id, payload) {
    const { data } = await api.put(`${C.api.miembros}/${id}`, payload);
    return data;
  },
  async updateMemberPhoto(id, file) {
    const fd = new FormData();
    fd.append("foto", file);
    const { data } = await api.put(`${C.api.miembros}/${id}/foto`, fd);
    return data;
  },
  async deleteMember(id) {
    const { data } = await api.delete(`${C.api.miembros}/${id}`);
    return data;
  },
  async createMedal(formData) {
    const { data } = await api.post(C.api.medallas, formData);
    return data;
  },
  async createMember(formData) {
    const { data } = await api.post(C.api.miembros, formData);
    return data;
  },
  async deleteMedal(id) {
    const { data } = await api.delete(`${C.api.medallas}/${id}`);
    return data;
  },
  async updateMedal(id, payload) {
    const { data } = await api.put(`${C.api.medallas}/${id}`, payload);
    return data;
  },
  async updateMedalImage(id, file) {
    const fd = new FormData();
    fd.append("imagen", file);
    const { data } = await api.put(`${C.api.medallas}/${id}/imagen`, fd);
    return data;
  },
  async getMiembroDelMes() {
    const { data } = await api.get("/api/miembro-del-mes");
    return data;
  },
  async setMiembroDelMes(miembro_id) {
    const { data } = await api.put("/api/miembro-del-mes", { miembro_id });
    return data;
  },
  async getAuditoria() {
    const { data } = await api.get(C.api.auditoria);
    return data;
  },
};

export default DataService;
