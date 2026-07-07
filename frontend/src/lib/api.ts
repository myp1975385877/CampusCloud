const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

export interface ApiError {
  message: string;
  statusCode: number;
}

class ApiClient {
  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('token');
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const token = this.getToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    };
    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }

    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch {
      throw {
        message: `无法连接后端服务，请确认 API 已启动（${API_URL}）`,
        statusCode: 0,
      } satisfies ApiError;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({
        message: res.statusText,
        statusCode: res.status,
      }));
      throw err;
    }

    return res.json();
  }

  login(email: string, password: string) {
    return this.request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  register(data: { email: string; password: string; name: string }) {
    return this.request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  getProfile() {
    return this.request<UserProfile>('/auth/profile');
  }

  getSchools() {
    return this.request<School[]>('/schools');
  }

  updateSchool(id: string, data: { requireActivityApproval?: boolean; requireNewsApproval?: boolean }) {
    return this.request<School>(`/schools/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  getOrganizations(schoolId: string) {
    return this.request<Organization[]>(`/organizations?schoolId=${schoolId}`);
  }

  getPublicOrg(schoolId: string, slug: string) {
    return this.request<PublicOrganization>(
      `/organizations/public/${schoolId}/${slug}`,
    );
  }

  getSitePreview(organizationId: string) {
    return this.request<SitePreview>(
      `/organizations/site-preview/${organizationId}`,
    );
  }

  getOrganization(id: string) {
    return this.request<OrganizationDetail>(`/organizations/${id}`);
  }

  createOrganization(data: {
    schoolId: string;
    name: string;
    slug: string;
    type?: string;
    description?: string;
  }) {
    return this.request<Organization>('/organizations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  deleteOrganization(id: string) {
    return this.request<Organization>(`/organizations/${id}`, {
      method: 'DELETE',
    });
  }

  getSchoolStats(schoolId: string) {
    return this.request<SchoolStats>(`/stats/school/${schoolId}`);
  }

  getSchoolActivities(schoolId: string) {
    return this.request<SchoolActivity[]>(`/school-portal/${schoolId}/activities`);
  }

  getSchoolMembers(schoolId: string) {
    return this.request<SchoolMember[]>(`/school-portal/${schoolId}/members`);
  }

  getSchoolMemberStats(schoolId: string) {
    return this.request<SchoolMemberStats>(`/school-portal/${schoolId}/members/stats`);
  }

  getSchoolAdvisors(schoolId: string) {
    return this.request<SchoolAdvisor[]>(`/school-portal/${schoolId}/advisors`);
  }

  getSchoolNews(schoolId: string, status?: string) {
    const q = status ? `?status=${status}` : '';
    return this.request<SchoolNewsItem[]>(`/school-portal/${schoolId}/news${q}`);
  }

  getSchoolHandovers(schoolId: string) {
    return this.request<SchoolHandover[]>(`/school-portal/${schoolId}/handovers`);
  }

  getSchoolHandoverRosters(schoolId: string, organizationId?: string) {
    const q = organizationId ? `?organizationId=${organizationId}` : '';
    return this.request<SchoolOrgTermRosters[]>(
      `/school-portal/${schoolId}/handovers/rosters${q}`,
    );
  }

  getPendingOrganizations(schoolId: string) {
    return this.request<Organization[]>(
      `/school-portal/${schoolId}/organizations/pending`,
    );
  }

  reviewSchoolActivity(id: string, approve: boolean) {
    return this.request(`/school-portal/activities/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ approve }),
    });
  }

  reviewSchoolNews(id: string, approve: boolean) {
    return this.request(`/school-portal/news/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ approve }),
    });
  }

  getSchoolAnnouncements(schoolId: string) {
    return this.request<SchoolAnnouncementItem[]>(
      `/school-portal/${schoolId}/announcements`,
    );
  }

  createSchoolAnnouncement(
    schoolId: string,
    data: { title: string; content: string; status?: string },
  ) {
    return this.request<SchoolAnnouncementItem>(
      `/school-portal/${schoolId}/announcements`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  updateSchoolAnnouncement(
    schoolId: string,
    id: string,
    data: { title?: string; content?: string; status?: string },
  ) {
    return this.request<SchoolAnnouncementItem>(
      `/school-portal/${schoolId}/announcements/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
    );
  }

  deleteSchoolAnnouncement(schoolId: string, id: string) {
    return this.request(`/school-portal/${schoolId}/announcements/${id}`, {
      method: 'DELETE',
    });
  }

  getAssessmentCycles(schoolId: string) {
    return this.request<AssessmentCycle[]>(
      `/school-portal/${schoolId}/assessments/cycles`,
    );
  }

  createAssessmentCycle(
    schoolId: string,
    data: {
      name: string;
      academicYear: string;
      startDate: string;
      endDate: string;
    },
  ) {
    return this.request<AssessmentCycle>(
      `/school-portal/${schoolId}/assessments/cycles`,
      { method: 'POST', body: JSON.stringify(data) },
    );
  }

  activateAssessmentCycle(schoolId: string, cycleId: string) {
    return this.request(
      `/school-portal/${schoolId}/assessments/cycles/${cycleId}/activate`,
      { method: 'POST' },
    );
  }

  getAssessmentSubmissions(schoolId: string, cycleId: string) {
    return this.request<AssessmentSubmission[]>(
      `/school-portal/${schoolId}/assessments/cycles/${cycleId}/submissions`,
    );
  }

  refreshAssessmentScores(schoolId: string, cycleId: string) {
    return this.request<AssessmentSubmission[]>(
      `/school-portal/${schoolId}/assessments/cycles/${cycleId}/refresh`,
      { method: 'POST' },
    );
  }

  publishAssessmentCycle(schoolId: string, cycleId: string) {
    return this.request(
      `/school-portal/${schoolId}/assessments/cycles/${cycleId}/publish`,
      { method: 'POST' },
    );
  }

  collegeReviewAssessment(
    schoolId: string,
    submissionId: string,
    data: { comment?: string; reviewAdjustScore?: number },
  ) {
    return this.request<AssessmentSubmission>(
      `/school-portal/${schoolId}/assessments/submissions/${submissionId}/college-review`,
      { method: 'PATCH', body: JSON.stringify(data) },
    );
  }

  schoolConfirmAssessment(
    schoolId: string,
    submissionId: string,
    data: { comment?: string; reviewAdjustScore?: number },
  ) {
    return this.request<AssessmentSubmission>(
      `/school-portal/${schoolId}/assessments/submissions/${submissionId}/school-confirm`,
      { method: 'PATCH', body: JSON.stringify(data) },
    );
  }

  getOrgAssessmentCycles(organizationId: string) {
    return this.request<AssessmentCycleWithSubmission[]>(
      `/assessments/organization/${organizationId}/cycles`,
    );
  }

  getOrgAssessmentSubmission(organizationId: string, cycleId: string) {
    return this.request<AssessmentSubmission>(
      `/assessments/organization/${organizationId}/cycles/${cycleId}`,
    );
  }

  updateOrgAssessmentSubmission(
    organizationId: string,
    submissionId: string,
    data: { summary?: string; manualFinanceScore?: number },
  ) {
    return this.request<AssessmentSubmission>(
      `/assessments/submissions/${submissionId}/org`,
      {
        method: 'PATCH',
        body: JSON.stringify({ organizationId, ...data }),
      },
    );
  }

  submitOrgAssessment(organizationId: string, submissionId: string) {
    return this.request<AssessmentSubmission>(
      `/assessments/submissions/${submissionId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ organizationId }),
      },
    );
  }

  addAssessmentAward(
    organizationId: string,
    submissionId: string,
    data: { title: string; level: string; description?: string },
  ) {
    return this.request<AssessmentSubmission>(
      `/assessments/submissions/${submissionId}/awards`,
      {
        method: 'POST',
        body: JSON.stringify({ organizationId, ...data }),
      },
    );
  }

  removeAssessmentAward(
    organizationId: string,
    submissionId: string,
    awardId: string,
  ) {
    return this.request<AssessmentSubmission>(
      `/assessments/submissions/${submissionId}/awards/${awardId}?organizationId=${organizationId}`,
      { method: 'DELETE' },
    );
  }

  updateOrganization(
    id: string,
    data: {
      name?: string;
      description?: string;
      logo?: string | null;
      status?: string;
      theme?: {
        primaryColor?: string;
        siteName?: string;
        footer?: {
          intro?: string;
          contactTitle?: string;
          contactLines?: string[];
          copyright?: string;
        };
      };
    },
  ) {
    return this.request<Organization>(`/organizations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  uploadOrgLogo(organizationId: string, file: File) {
    const formData = new FormData();
    formData.append('logo', file);
    const token = this.getToken();
    return fetch(`${API_URL}/organizations/${organizationId}/logo`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Logo 上传失败' }));
        throw err;
      }
      return res.json() as Promise<Organization>;
    });
  }

  removeOrgLogo(organizationId: string) {
    return this.request<Organization>(`/organizations/${organizationId}/logo`, {
      method: 'DELETE',
    });
  }

  getOrgCarouselSlides(organizationId: string) {
    return this.request<OrgCarouselSlide[]>(
      `/organizations/${organizationId}/carousel`,
    );
  }

  createOrgCarouselSlide(
    organizationId: string,
    data: { title?: string; subtitle?: string; linkUrl?: string },
  ) {
    return this.request<OrgCarouselSlide>(
      `/organizations/${organizationId}/carousel`,
      { method: 'POST', body: JSON.stringify(data) },
    );
  }

  updateOrgCarouselSlide(
    organizationId: string,
    slideId: string,
    data: {
      title?: string;
      subtitle?: string;
      linkUrl?: string;
      enabled?: boolean;
    },
  ) {
    return this.request<OrgCarouselSlide>(
      `/organizations/${organizationId}/carousel/${slideId}`,
      { method: 'PATCH', body: JSON.stringify(data) },
    );
  }

  reorderOrgCarouselSlides(organizationId: string, orderedIds: string[]) {
    return this.request<OrgCarouselSlide[]>(
      `/organizations/${organizationId}/carousel/reorder`,
      { method: 'PATCH', body: JSON.stringify({ orderedIds }) },
    );
  }

  deleteOrgCarouselSlide(organizationId: string, slideId: string) {
    return this.request<{ success: boolean }>(
      `/organizations/${organizationId}/carousel/${slideId}`,
      { method: 'DELETE' },
    );
  }

  uploadOrgCarouselImage(organizationId: string, slideId: string, file: File) {
    const formData = new FormData();
    formData.append('image', file);
    const token = this.getToken();
    return fetch(
      `${API_URL}/organizations/${organizationId}/carousel/${slideId}/image`,
      {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      },
    ).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: '图片上传失败' }));
        throw err;
      }
      return res.json() as Promise<OrgCarouselSlide>;
    });
  }

  uploadMemberAvatar(memberId: string, file: File) {
    const formData = new FormData();
    formData.append('avatar', file);
    const token = this.getToken();
    return fetch(`${API_URL}/members/${memberId}/avatar`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: '照片上传失败' }));
        throw err;
      }
      return res.json() as Promise<OrgMember>;
    });
  }

  removeMemberAvatar(memberId: string) {
    return this.request<OrgMember>(`/members/${memberId}/avatar`, {
      method: 'DELETE',
    });
  }

  getOrgStats(organizationId: string) {
    return this.request<OrgStats>(`/stats/organization/${organizationId}`);
  }

  getMembers(organizationId: string) {
    return this.request<OrgMember[]>(`/members/organization/${organizationId}`);
  }

  getOrgDepartments(organizationId: string) {
    return this.request<OrgDepartment[]>(
      `/members/departments/organization/${organizationId}`,
    );
  }

  createOrgDepartment(data: {
    organizationId: string;
    name: string;
    description?: string;
    sortOrder?: number;
  }) {
    return this.request<OrgDepartment>('/members/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateOrgDepartment(
    id: string,
    data: { name?: string; description?: string; sortOrder?: number },
  ) {
    return this.request<OrgDepartment>(`/members/departments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteOrgDepartment(id: string) {
    return this.request<OrgDepartment>(`/members/departments/${id}`, {
      method: 'DELETE',
    });
  }

  getOrgPositions(organizationId: string) {
    return this.request<OrgPosition[]>(
      `/members/positions/organization/${organizationId}`,
    );
  }

  createOrgPosition(data: {
    organizationId: string;
    name: string;
    departmentId?: string;
    description?: string;
    sortOrder?: number;
  }) {
    return this.request<OrgPosition>('/members/positions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateOrgPosition(
    id: string,
    data: {
      name?: string;
      departmentId?: string | null;
      description?: string;
      sortOrder?: number;
    },
  ) {
    return this.request<OrgPosition>(`/members/positions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteOrgPosition(id: string) {
    return this.request<OrgPosition>(`/members/positions/${id}`, {
      method: 'DELETE',
    });
  }

  createMember(
    organizationId: string,
    data: {
      email: string;
      name: string;
      role?: string;
      department?: string;
      position?: string;
      phone?: string;
      studentId?: string;
      idCard?: string;
      faculty?: string;
      grade?: string;
      bio?: string;
    },
  ) {
    return this.request<OrgMember>(`/members/organization/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateMember(
    memberId: string,
    data: {
      role?: string;
      department?: string;
      position?: string;
      status?: string;
      name?: string;
      phone?: string;
      studentId?: string;
      idCard?: string;
      faculty?: string;
      grade?: string;
      bio?: string;
    },
  ) {
    return this.request<OrgMember>(`/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  removeMember(memberId: string) {
    return this.request<OrgMember>(`/members/${memberId}`, {
      method: 'DELETE',
    });
  }

  getMemberRolePermissions() {
    return this.request<RolePermissionsResponse>('/members/roles/permissions');
  }

  assignMemberRole(memberId: string, role: string) {
    return this.request<OrgMember>(`/members/${memberId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  resetMemberPassword(memberId: string, password?: string) {
    return this.request<ResetMemberPasswordResult>(
      `/members/${memberId}/reset-password`,
      {
        method: 'PATCH',
        body: JSON.stringify(password ? { password } : {}),
      },
    );
  }

  importMembers(
    organizationId: string,
    members: Array<{
      email: string;
      name: string;
      department?: string;
      position?: string;
      role?: string;
      phone?: string;
      studentId?: string;
      idCard?: string;
      faculty?: string;
      grade?: string;
    }>,
  ) {
    return this.request<{
      created: number;
      skipped: number;
      errors: string[];
      departmentsSynced?: number;
      positionsSynced?: number;
    }>(
      '/members/import',
      {
        method: 'POST',
        body: JSON.stringify({ organizationId, members }),
      },
    );
  }

  submitJoinApplication(
    schoolId: string,
    slug: string,
    data: {
      name: string;
      email: string;
      phone?: string;
      department?: string;
      grade?: string;
      message?: string;
    },
  ) {
    return this.request<JoinApplication>(
      `/join-applications/public/${schoolId}/${slug}`,
      { method: 'POST', body: JSON.stringify(data) },
    );
  }

  getJoinApplications(organizationId: string) {
    return this.request<JoinApplication[]>(
      `/join-applications/organization/${organizationId}`,
    );
  }

  approveJoinApplication(id: string, reviewNote?: string) {
    return this.request<JoinApplication>(`/join-applications/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewNote }),
    });
  }

  rejectJoinApplication(id: string, reviewNote?: string) {
    return this.request<JoinApplication>(`/join-applications/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewNote }),
    });
  }

  getActivities(organizationId: string) {
    return this.request<Activity[]>(`/activities/organization/${organizationId}`);
  }

  createActivity(data: {
    organizationId: string;
    schoolId: string;
    title: string;
    description?: string;
    location?: string;
    startTime: string;
    endTime: string;
    maxParticipants?: number;
    status?: string;
  }) {
    return this.request<Activity>('/activities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateActivity(
    id: string,
    data: {
      title?: string;
      description?: string;
      location?: string;
      startTime?: string;
      endTime?: string;
      maxParticipants?: number;
      status?: string;
    },
  ) {
    return this.request<Activity>(`/activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteActivity(id: string) {
    return this.request<Activity>(`/activities/${id}`, {
      method: 'DELETE',
    });
  }

  getActivity(id: string) {
    return this.request<ActivityDetail>(`/activities/${id}`);
  }

  getActivityStats(id: string) {
    return this.request<ActivityStats>(`/activities/${id}/stats`);
  }

  getActivityRegistrations(id: string) {
    return this.request<ActivityRegistration[]>(`/activities/${id}/registrations`);
  }

  getMyActivityRegistration(activityId: string) {
    return this.request<ActivityRegistration | null>(
      `/activities/${activityId}/my-registration`,
    );
  }

  registerActivity(activityId: string) {
    return this.request<ActivityRegistration>('/activities/register', {
      method: 'POST',
      body: JSON.stringify({ activityId }),
    });
  }

  cancelActivityRegistration(registrationId: string) {
    return this.request<ActivityRegistration>(
      `/activities/registrations/${registrationId}/cancel`,
      { method: 'POST' },
    );
  }

  requestActivityLeave(registrationId: string, leaveReason: string) {
    return this.request<ActivityRegistration>(
      `/activities/registrations/${registrationId}/leave`,
      {
        method: 'POST',
        body: JSON.stringify({ leaveReason }),
      },
    );
  }

  approveActivityLeave(registrationId: string) {
    return this.request<ActivityRegistration>(
      `/activities/registrations/${registrationId}/leave/approve`,
      { method: 'PATCH' },
    );
  }

  rejectActivityLeave(registrationId: string) {
    return this.request<ActivityRegistration>(
      `/activities/registrations/${registrationId}/leave/reject`,
      { method: 'PATCH' },
    );
  }

  checkInActivity(activityId: string) {
    return this.request<ActivityCheckIn>('/activities/checkin', {
      method: 'POST',
      body: JSON.stringify({ activityId }),
    });
  }

  checkInActivityByQr(token: string) {
    return this.request<ActivityCheckIn>('/activities/checkin/scan', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  getActivityQrCode(activityId: string) {
    return this.request<ActivityQrData>(`/activities/${activityId}/qrcode`);
  }

  updateActivityRegistration(registrationId: string, status: string) {
    return this.request<ActivityRegistration>(
      `/activities/registrations/${registrationId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  }

  getNews(organizationId: string) {
    return this.request<NewsItem[]>(`/news/organization/${organizationId}`);
  }

  getNewsCategories(organizationId: string) {
    return this.request<NewsCategory[]>(
      `/news/categories/organization/${organizationId}`,
    );
  }

  createNewsCategory(data: {
    organizationId: string;
    name: string;
    description?: string;
    sortOrder?: number;
  }) {
    return this.request<NewsCategory>('/news/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateNewsCategory(
    id: string,
    data: { name?: string; description?: string; sortOrder?: number },
  ) {
    return this.request<NewsCategory>(`/news/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteNewsCategory(id: string) {
    return this.request<NewsCategory>(`/news/categories/${id}`, {
      method: 'DELETE',
    });
  }

  createNews(data: {
    organizationId: string;
    schoolId: string;
    title: string;
    content: string;
    categoryId?: string;
    status?: string;
  }) {
    return this.request<NewsItem>('/news', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateNews(
    id: string,
    data: {
      title?: string;
      content?: string;
      categoryId?: string | null;
      status?: string;
    },
  ) {
    return this.request<NewsItem>(`/news/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteNews(id: string) {
    return this.request<NewsItem>(`/news/${id}`, { method: 'DELETE' });
  }

  getFiles(
    organizationId: string,
    params?: {
      categoryId?: string;
      archived?: boolean;
      keyword?: string;
      term?: string;
    },
  ) {
    const qs = new URLSearchParams();
    if (params?.categoryId) qs.set('categoryId', params.categoryId);
    if (params?.archived !== undefined) qs.set('archived', String(params.archived));
    if (params?.keyword) qs.set('keyword', params.keyword);
    if (params?.term) qs.set('term', params.term);
    const query = qs.toString();
    return this.request<FileListResult>(
      `/files/organization/${organizationId}${query ? `?${query}` : ''}`,
    );
  }

  getFileCategories(organizationId: string) {
    return this.request<FileCategory[]>(
      `/files/categories/organization/${organizationId}`,
    );
  }

  createFileCategory(data: {
    organizationId: string;
    name: string;
    description?: string;
    isArchive?: boolean;
    sortOrder?: number;
  }) {
    return this.request<FileCategory>('/files/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateFileCategory(
    id: string,
    data: {
      name?: string;
      description?: string;
      isArchive?: boolean;
      sortOrder?: number;
    },
  ) {
    return this.request<FileCategory>(`/files/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteFileCategory(id: string) {
    return this.request<FileCategory>(`/files/categories/${id}`, {
      method: 'DELETE',
    });
  }

  getFileStats(organizationId: string) {
    return this.request<{ total: number; archived: number; categories: number }>(
      `/files/stats/organization/${organizationId}`,
    );
  }

  uploadFile(formData: FormData) {
    const token = this.getToken();
    return fetch(`${API_URL}/files/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({
          message: res.statusText,
          statusCode: res.status,
        }));
        throw err;
      }
      return res.json() as Promise<FileItem>;
    });
  }

  updateFile(
    id: string,
    data: {
      name?: string;
      categoryId?: string | null;
      description?: string;
      archived?: boolean;
      term?: string;
      visibility?: string;
    },
  ) {
    return this.request<FileItem>(`/files/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  deleteFile(id: string) {
    return this.request<FileItem>(`/files/${id}`, { method: 'DELETE' });
  }

  async downloadFile(id: string, filename: string) {
    const token = this.getToken();
    const res = await fetch(`${API_URL}/files/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: '下载失败' }));
      throw err;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  getHandovers(organizationId: string) {
    return this.request<Handover[]>(`/handovers/organization/${organizationId}`);
  }

  getHandoverPreview(organizationId: string) {
    return this.request<HandoverPreview>(`/handovers/preview/${organizationId}`);
  }

  getHandover(id: string) {
    return this.request<Handover>(`/handovers/${id}`);
  }

  createHandover(data: {
    organizationId: string;
    fromTerm: string;
    toTerm: string;
    summary?: string;
  }) {
    return this.request<Handover>('/handovers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  executeHandover(data: {
    organizationId: string;
    fromTerm: string;
    toTerm: string;
    summary?: string;
    retireMemberIds?: string[];
    promotions?: Array<{
      memberId: string;
      role?: string;
      position?: string;
      department?: string;
    }>;
    successions?: Array<{
      outgoingMemberId: string;
      incomingMemberId?: string;
      vacate?: boolean;
    }>;
    archiveFiles?: boolean;
  }) {
    return this.request<Handover>('/handovers/execute', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  completeHandover(id: string, data?: { summary?: string; archiveFiles?: boolean }) {
    return this.request<Handover>(`/handovers/${id}/complete`, {
      method: 'PATCH',
      body: JSON.stringify(data ?? {}),
    });
  }
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  schoolId?: string;
}

export interface UserProfile extends User {
  avatar?: string;
  phone?: string;
  school?: {
    id: string;
    code: string;
    name: string;
    requireActivityApproval?: boolean;
    requireNewsApproval?: boolean;
  };
  orgMemberships?: Array<{
    id: string;
    role: string;
    position?: string;
    organization: {
      id: string;
      name: string;
      slug: string;
      type: string;
      description?: string;
      theme?: { primaryColor?: string };
      schoolId?: string;
      school?: { code: string; name: string; requireActivityApproval?: boolean; requireNewsApproval?: boolean };
    };
  }>;
}

export interface SitePreview {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  theme?: {
    primaryColor?: string;
    siteName?: string;
    footer?: {
      intro?: string;
      contactTitle?: string;
      contactLines?: string[];
      copyright?: string;
    };
  };
  school: { code: string; name: string };
  publishedNews: number;
  publishedActivities: number;
  sitePath: string;
  _count: {
    members: number;
    news: number;
    activities: number;
  };
}

export interface School {
  id: string;
  name: string;
  code: string;
  domain?: string;
  logo?: string;
  status: string;
  requireActivityApproval?: boolean;
  requireNewsApproval?: boolean;
  _count?: { organizations: number; users: number };
}

export interface OrgCarouselSlide {
  id: string;
  organizationId: string;
  title?: string | null;
  subtitle?: string | null;
  linkUrl?: string | null;
  imageUrl?: string | null;
  sortOrder: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  type: string;
  description?: string;
  logo?: string;
  status: string;
  schoolId?: string;
  school?: { id: string; name: string; code: string };
  sitePath?: string;
  _count?: { members: number; activities: number; news?: number };
}

export interface OrganizationDetail extends Organization {
  school?: { id: string; name: string; code: string };
  _count?: { members: number; activities: number; news: number };
}

export interface SchoolStats {
  overview: {
    orgCount: number;
    userCount: number;
    activityCount: number;
    newsCount: number;
    memberCount: number;
    activeOrgCount: number;
  };
  organizations: Array<{
    id: string;
    name: string;
    slug: string;
    type: string;
    status: string;
    memberCount: number;
    activityCount: number;
    newsCount: number;
    orgAdmins: Array<{
      memberId: string;
      id: string;
      name: string;
      email: string;
    }>;
    advisors: Array<{
      memberId: string;
      id: string;
      name: string;
      email: string;
    }>;
  }>;
}

export interface ResetMemberPasswordResult {
  memberId: string;
  email: string;
  name: string;
  organizationName: string;
  temporaryPassword: string;
}

export interface SchoolActivity {
  id: string;
  title: string;
  location?: string;
  startTime: string;
  endTime: string;
  status: string;
  organization: { id: string; name: string; slug: string };
  _count: { registrations: number };
}

export interface SchoolMember {
  id: string;
  role: string;
  department?: string;
  position?: string;
  bio?: string;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    faculty?: string;
    grade?: string;
    studentId?: string;
    phone?: string;
  };
  organization: { id: string; name: string };
}

export interface SchoolMemberStats {
  total: number;
  byGrade: Array<{ name: string; count: number }>;
  byFaculty: Array<{ name: string; count: number }>;
  orgRanking: Array<{ organizationId: string; name: string; count: number }>;
}

export interface SchoolAdvisor {
  id: string;
  joinedAt: string;
  user: { id: string; name: string; email: string; phone?: string };
  organization: { id: string; name: string };
}

export interface SchoolNewsItem {
  id: string;
  title: string;
  content: string;
  category?: string;
  categoryId?: string;
  categoryRef?: { id: string; name: string };
  status: string;
  createdAt: string;
  publishedAt?: string;
  organization: { id: string; name: string };
}

export interface SchoolAnnouncementItem {
  id: string;
  title: string;
  content: string;
  status: string;
  createdAt: string;
  publishedAt?: string;
  createdBy?: { id: string; name: string };
}

export interface AssessmentCycle {
  id: string;
  name: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  status: string;
  publishedAt?: string;
  _count?: { submissions: number };
}

export interface AssessmentAward {
  id: string;
  title: string;
  level: string;
  description?: string;
  attachmentUrl?: string;
}

export interface AssessmentSubmission {
  id: string;
  cycleId: string;
  organizationId: string;
  status: string;
  summary?: string;
  autoScore?: number;
  manualFinanceScore?: number;
  reviewAdjustScore?: number;
  finalScore?: number;
  grade?: string;
  rank?: number;
  metricsSnapshot?: Record<string, unknown>;
  scoreBreakdown?: Array<{
    key: string;
    name: string;
    maxScore: number;
    score: number;
    items: Array<{
      key: string;
      name: string;
      maxScore: number;
      score: number;
      detail?: string;
    }>;
  }>;
  collegeComment?: string;
  schoolComment?: string;
  submittedAt?: string;
  organization: { id: string; name: string; slug: string; type: string };
  awards?: AssessmentAward[];
  reviewLogs?: Array<{
    id: string;
    step: string;
    action: string;
    comment?: string;
    createdAt: string;
    reviewer?: { name: string };
  }>;
}

export interface AssessmentCycleWithSubmission extends AssessmentCycle {
  submissions: AssessmentSubmission[];
}

export interface SchoolHandover {
  id: string;
  fromTerm: string;
  toTerm: string;
  summary?: string;
  completedAt?: string;
  createdAt: string;
  organization: { id: string; name: string; currentTerm?: string };
}

export interface SchoolTermMember {
  memberId: string;
  name: string;
  email?: string;
  role: string;
  position?: string;
  department?: string;
}

export interface SchoolTermRoster {
  term: string;
  isCurrent: boolean;
  inProgress?: boolean;
  handoverId?: string;
  fromTerm?: string;
  toTerm?: string;
  snapshotAt?: string;
  completedAt?: string | null;
  memberCount: number;
  members: SchoolTermMember[];
}

export interface SchoolOrgTermRosters {
  organization: { id: string; name: string; currentTerm?: string };
  terms: SchoolTermRoster[];
}

export interface PublicOrganization extends Organization {
  school?: { id: string; name: string; code: string };
  members: Array<{
    id: string;
    role: string;
    position?: string;
    user: { id: string; name: string; avatar?: string };
  }>;
  news: Array<{
    id: string;
    title: string;
    content?: string;
    cover?: string;
    publishedAt?: string;
    category?: string;
  }>;
  activities: Array<{
    id: string;
    title: string;
    description?: string;
    location?: string;
    startTime: string;
    endTime: string;
  }>;
  _count?: {
    members: number;
    news: number;
    activities: number;
  };
  schoolAnnouncements?: Array<{
    id: string;
    title: string;
    content?: string;
    publishedAt?: string;
    createdAt: string;
  }>;
}

export interface OrgStats {
  overview: {
    memberCount: number;
    activeMembers: number;
    activityCount: number;
    newsCount: number;
    fileCount: number;
    participationRate: number;
  };
  recentActivities: Array<{
    id: string;
    title: string;
    registrations: number;
    checkIns: number;
    endTime: string;
  }>;
}

export interface OrgDepartment {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  sortOrder: number;
  memberCount?: number;
  _count?: { positions: number };
  createdAt: string;
  updatedAt: string;
}

export interface OrgPosition {
  id: string;
  organizationId: string;
  departmentId?: string;
  name: string;
  description?: string;
  sortOrder: number;
  memberCount?: number;
  department?: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface JoinApplication {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  grade?: string;
  message?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface RolePermissionsResponse {
  permissions: Record<string, string>;
  roles: Array<{
    role: string;
    label: string;
    description: string;
    permissions: string[];
  }>;
}

export interface OrgMember {
  id: string;
  role: string;
  department?: string;
  position?: string;
  bio?: string;
  status: string;
  joinedAt: string;
  user: {
    id: string;
    email: string;
    name: string;
    avatar?: string;
    phone?: string;
    studentId?: string;
    idCard?: string;
    faculty?: string;
    grade?: string;
  };
}

export interface Activity {
  id: string;
  title: string;
  description?: string;
  location?: string;
  startTime: string;
  endTime: string;
  maxParticipants?: number;
  status: string;
  _count?: { registrations: number; checkIns: number };
}

export interface ActivityRegistration {
  id: string;
  activityId: string;
  userId: string;
  status: string;
  leaveReason?: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    phone?: string;
  };
}

export interface ActivityCheckIn {
  id: string;
  activityId: string;
  userId: string;
  checkedAt: string;
  method: string;
  user?: { id: string; name: string; email: string };
}

export interface ActivityDetail extends Activity {
  registrations?: ActivityRegistration[];
}

export interface ActivityStats {
  activityId: string;
  title: string;
  status: string;
  maxParticipants?: number;
  totalRegistrations: number;
  approved: number;
  pending: number;
  leaveRequested: number;
  leaveApproved: number;
  checkIns: number;
  attendanceRate: number;
  fillRate: number | null;
  byStatus: Array<{ status: string; count: number }>;
  recentRegistrations: Array<{
    id: string;
    userName: string;
    status: string;
    createdAt: string;
  }>;
}

export interface ActivityQrData {
  type: string;
  activityId: string;
  token: string;
  expiresAt: string;
  payload: string;
}

export interface NewsCategory {
  id: string;
  name: string;
  description?: string;
  sortOrder: number;
  _count?: { news: number };
}

export interface NewsItem {
  id: string;
  title: string;
  content: string;
  cover?: string;
  category?: string;
  categoryId?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
  categoryRef?: { id: string; name: string };
}

export interface FileCategory {
  id: string;
  name: string;
  description?: string;
  isArchive: boolean;
  sortOrder: number;
  _count?: { files: number };
}

export interface FileListResult {
  items: FileItem[];
  canManage: boolean;
}

export interface FileItem {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  category?: string;
  categoryId?: string;
  description?: string;
  archived: boolean;
  term?: string;
  size: number;
  visibility: string;
  createdAt: string;
  uploadedBy: { id: string; name: string };
  categoryRef?: { id: string; name: string; isArchive: boolean };
}

export interface HandoverSnapshot {
  snapshotAt: string;
  fromTerm: string;
  memberCount: number;
  activityCount: number;
  newsCount: number;
  fileCount: number;
  archivedFileCount?: number;
  cadres?: Array<{
    memberId: string;
    name: string;
    email: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  members?: Array<{
    memberId: string;
    name: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  activities?: Array<{ id: string; title: string; status: string; startTime: string }>;
  news?: Array<{ id: string; title: string; status: string; publishedAt?: string }>;
  actions?: {
    retiredMemberIds: string[];
    promotions?: Array<{ memberId: string; role?: string; position?: string; department?: string }>;
    successions?: Array<{
      outgoingMemberId: string;
      incomingMemberId?: string;
      vacate?: boolean;
    }>;
    filesArchived: boolean;
  };
}

export interface HandoverPositionSlot {
  slotKey: string;
  department?: string;
  position: string;
  role: string;
  outgoing?: {
    memberId: string;
    userId: string;
    name: string;
    email: string;
    role: string;
    position?: string;
    department?: string;
  };
}

export interface HandoverPreview {
  currentTerm?: string;
  organizationName: string;
  snapshot: HandoverSnapshot;
  cadres: Array<{
    memberId: string;
    userId: string;
    name: string;
    email: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  activeMembers: Array<{
    memberId: string;
    name: string;
    role: string;
    position?: string;
    department?: string;
  }>;
  positionSlots: HandoverPositionSlot[];
}

export interface Handover {
  id: string;
  fromTerm: string;
  toTerm: string;
  summary?: string;
  dataSnapshot?: HandoverSnapshot;
  completedAt?: string;
  createdAt: string;
}

export const api = new ApiClient();
