export function createGrowthPages(ui) {
  const { api, lookup, options, path, query, labels, area, panel, details, compact, row, list, facts, search,
    form, field, note, times, dateField, hidden, placeholder, selection, programField,
    href, primary, badge, escape, hm, timestamp, today, home, academics } = ui;

  const common = record => hidden('target', record.id) + hidden('version', record.revision || record.version);
  const block = value => `<p class="long-text">${escape(value)}</p>`;
  const linkTo = (section, target) => home() + '/' + section + (target ? '/' + target : '');
  const studentField = students => field('student_id', 'Học viên', { choices: placeholder(selection(students)) });
  const on = () => today().slice(0, 7);
  const evidence = () => note('evidence', 'Minh chứng nội bộ', '', 1600);
  const sharedSummary = value => note('summary', 'Nhận xét sẽ gửi phụ huynh khi công bố', value, 3000);
  const labelRows = value => Object.entries(value).map(([key, count]) => [labels[key], String(count)]);

  async function studentList(section) {
    const data = await lookup('/growth/students');
    return search('Tên học viên') + panel('Chọn học viên', list(data, student =>
      href(linkTo(section, student.id), student.name), 'Chưa có học viên trong phạm vi của bạn.'));
  }

  function assessmentRow(record, internal = false) {
    return row(escape(record.criterion_name || record.criterion), record.program + ' · Phiên bản ' + record.rubric_version +
      ' · ' + record.assessed_on, `<strong>${record.score}/4</strong>`) +
      (internal ? block(record.evidence) : '');
  }

  async function assessmentPage(target) {
    if (!target) {
      let rubrics = '';
      if (academics()) {
        const current = await options('/rubrics?latest=true');
        rubrics = details('Chốt phiên bản tiêu chí theo chương trình', form(programField() +
          field('title', 'Tên bộ tiêu chí') +
          note('criteria', 'Mỗi dòng một tiêu chí (tối đa 12)', '', 2900), 'Lưu phiên bản tiêu chí', 'rubric-create')) +
          panel('Bộ tiêu chí đang áp dụng', compact(current, item => row(escape(item.title), item.program + ' · Phiên bản ' + item.version) +
            `<ul>${item.criteria.map(criterion => '<li>' + escape(criterion) + '</li>').join('')}</ul>`));
      }
      area('Đánh giá học tập', rubrics + await studentList('assessments'));
      return;
    }
    const params = new URLSearchParams(query);
    params.set('student_id', target);
    const [data, records, rubrics] = await Promise.all([api('/growth-records/' + target), api('/assessments?' + params), options('/rubrics?latest=true')]);
    const criteria = rubrics.flatMap(rubric => rubric.criteria.map((criterion, index) =>
      [rubric.id + ':' + index, rubric.program + ' · ' + criterion]));
    const add = criteria.length ? details('Ghi đánh giá', form(hidden('student_id', target) +
      field('rubric_criterion', 'Chương trình và tiêu chí', { choices: placeholder(criteria) }) +
      field('score', 'Mức đánh giá', { choices: [['1','1 · Cần hỗ trợ'],['2','2 · Đang phát triển'],['3','3 · Đạt'],['4','4 · Vượt kỳ vọng']] }) +
      dateField('assessed_on', 'Ngày đánh giá') + evidence(), 'Lưu đánh giá', 'assessment-create'), true) :
      panel('Ghi đánh giá', '<p class="muted">Cần bộ tiêu chí đang áp dụng cho chương trình.</p>');
    area('Đánh giá · ' + data.student.name, href(linkTo('assessments'), 'Đánh giá') + add +
      panel('Lịch sử đánh giá', list(records, item => assessmentRow(item, true))));
  }

  const coachRow = item => row(href(linkTo('coaching', item.id), item.student || 'Coaching'), hm(item.starts) + ' · ' + item.teacher, badge(item.state));
  async function coachingPage(target) {
    if (!target) {
      const [data, students, coaches] = await Promise.all([lookup('/coaching-sessions'), options('/growth/students'), options('/growth/coaches')]);
      const add = students.length && coaches.length ? details('Lập lịch coaching', form(studentField(students) +
        field('teacher_id', 'Giáo viên', { choices: placeholder(selection(coaches)) }) + times(), 'Lập lịch', 'coach-create')) : '';
      area('Coaching', add + search('Học viên hoặc giáo viên') + panel('Các buổi coaching', list(data, coachRow)), 'Giờ Việt Nam');
      return;
    }
    const coach = await api('/coaching-sessions/' + target);
    const actions = coach.state === 'scheduled' ? details('Ghi kết quả coaching', form(common(coach) + hidden('action','completed') +
      note('note','Ghi chú nội bộ','',1600) + note('goal','Mục tiêu buổi tiếp theo','',600), 'Hoàn tất buổi coaching', 'coach-update'), true) +
      details('Đổi lịch', form(common(coach) + hidden('action','reschedule') + times(coach), 'Lưu giờ mới', 'coach-update')) +
      details('Hủy buổi coaching', form(common(coach) + hidden('action','cancelled') + note('note','Lý do nội bộ','',1600), 'Hủy buổi', 'coach-update')) : '';
    area('Coaching · ' + coach.student, href(linkTo('coaching'), 'Coaching') +
      panel('Chi tiết buổi', badge(coach.state) + facts([['Giáo viên', coach.teacher], ['Bắt đầu', hm(coach.starts)], ['Kết thúc', hm(coach.ends)]]) +
        (coach.note ? '<h3>Ghi chú nội bộ</h3>' + block(coach.note) : '') +
        (coach.goal ? '<h3>Mục tiêu buổi tiếp theo</h3>' + block(coach.goal) : '')) + actions, 'Giờ Việt Nam');
  }

  const attendanceRow = item => row(escape(item.class_name), hm(item.starts), badge(item.attendance));
  const milestoneRow = (item, internal = false) => row(escape(item.title), item.challenge + ' · ' + item.awarded_on,
    internal ? badge(item.published_at ? 'published' : 'draft') : '') +
    block(item.milestone) + (internal ? '<p class="meta">Minh chứng nội bộ</p>' + block(item.evidence) : '');
  async function passportPage(target) {
    if (!target) {
      area('Growth Passport', await studentList('growth-passport'));
      return;
    }
    const data = await api('/growth-records/' + target);
    area('Growth Passport · ' + data.student.name, href(linkTo('growth-passport'), 'Growth Passport') +
      `<div class="actions">${primary(linkTo('assessments', target), 'Xem đánh giá')}${href(linkTo('parent-reports') + '?student_id=' + target, 'Xem báo cáo phụ huynh')}</div>` +
      panel('Chuyên cần gần đây', compact(data.attendance, attendanceRow)) +
      panel('Đánh giá và minh chứng', compact(data.assessments, item => assessmentRow(item, true))) +
      panel('Mục tiêu coaching', compact(data.coaching, item => row(
        item.teacher ? href(linkTo('coaching', item.id), 'Mở buổi coaching') : 'Coaching', hm(item.starts)) + block(item.goal))) +
      panel('Thành tích và cột mốc', compact(data.achievements, item => milestoneRow(item, true))));
  }

  function reportBody(report) {
    return panel('Nhận xét gửi phụ huynh', block(report.summary)) +
      panel('Chuyên cần trong kỳ', facts(labelRows(report.snapshot.attendance))) +
      panel('Đánh giá trong kỳ', compact(report.snapshot.assessments, item => assessmentRow(item))) +
      panel('Coaching trong kỳ', facts([['Số buổi hoàn tất', String(report.snapshot.coaching_completed)]]));
  }
  const transition = (record, action, label, command) =>
    form(common(record) + hidden('action', action), label, command);

  async function reportPage(target) {
    if (!target) {
      const [data, students] = await Promise.all([lookup('/parent-reports'), options('/growth/students')]);
      const add = students.length ? details('Tạo bản nháp báo cáo', form(field('student_id', 'Học viên', {
        choices: placeholder(selection(students)), value: query.get('student_id') || ''
      }) + field('period','Kỳ báo cáo (YYYY-MM)', { value: on(), maxlength: 7 }) +
        sharedSummary(''), 'Tạo bản nháp', 'growth-report-create')) : '';
      const allLink = query.has('student_id') ? href(linkTo('parent-reports'), 'Xem mọi báo cáo') : search('Tên học viên hoặc kỳ');
      area('Báo cáo phụ huynh', add + allLink + panel('Phiên bản báo cáo', list(data, item =>
        row(href(linkTo('parent-reports', item.id), item.student), item.period + ' · Bản ' + item.edition, badge(item.state)))));
      return;
    }
    const report = await api('/parent-reports/' + target);
    let actions = '';
    if (report.state === 'draft') {
      actions = details('Sửa bản nháp và cập nhật số liệu', form(common(report) + hidden('action','edit') +
        sharedSummary(report.summary), 'Lưu và cập nhật số liệu', 'growth-report-update')) +
        panel('Gửi duyệt', transition(report,'submit','Gửi Sandy duyệt','growth-report-update'));
    } else if (academics() && ['submitted','approved'].includes(report.state)) {
      const approve = report.state === 'submitted';
      actions = panel(approve ? 'Duyệt nội dung xem trước' : 'Chia sẻ với phụ huynh đã xác minh',
        transition(report, approve ? 'approve' : 'publish', approve ? 'Duyệt báo cáo' : 'Công bố báo cáo', 'growth-report-update') +
        transition(report,'return','Trả về bản nháp','growth-report-update'));
    }
    area('Báo cáo · ' + report.student, href(linkTo('parent-reports'), 'Báo cáo phụ huynh') +
      panel('Phiên bản', badge(report.state) + facts([['Kỳ', report.period], ['Bản', String(report.edition)],
        ['Đã công bố', report.published_at ? timestamp(report.published_at) : '—']])) +
      reportBody(report) + actions, report.state === 'published' ? '' : 'Nội dung xem trước dành cho phụ huynh');
  }

  function challengeFields(event) {
    return field('title','Tên hoạt động',{ value: event?.title }) +
      note('description','Mô tả hoạt động sẽ chia sẻ khi công bố',event?.description || '',1200) +
      dateField('event_on','Ngày hoạt động',event?.event_on);
  }
  async function challengePage(target) {
    if (!target) {
      const data = await lookup('/challenges');
      area('Challenge Club', details('Tạo hoạt động', form(challengeFields(), 'Tạo hoạt động', 'challenge-create')) +
        search('Tên hoạt động') + panel('Hoạt động', list(data, item =>
          row(href(linkTo('challenges', item.id), item.title), item.event_on, badge(item.state)))));
      return;
    }
    const event = await api('/challenges/' + target);
    const draft = event.state === 'draft';
    let actions = '';
    if (draft) {
      const students = (await options('/growth/students')).filter(item => !event.participants.some(entry => entry.student_id === item.id));
      actions = details('Cập nhật hoạt động', form(common(event) + hidden('action','edit') + challengeFields(event), 'Lưu hoạt động','challenge-update')) +
        (students.length ? details('Thêm học viên', form(common(event) + hidden('action','add') + studentField(students),
          'Thêm học viên','challenge-participant')) : '');
    }
    const participants = compact(event.participants, item => {
      const entry = common(event) + hidden('student_id', item.student_id);
      let control = '';
      if (draft) {
        control = details('Ghi kết quả', form(entry + hidden('action','result') +
          field('result','Kết quả',{ choices: [['completed','Hoàn tất'],['absent','Vắng']], value: item.result }) +
          note('note','Ghi chú nội bộ',item.note,1200,false), 'Lưu kết quả','challenge-participant')) +
          (!item.result ? form(entry + hidden('action','remove'), 'Bỏ khỏi danh sách','challenge-participant') : '');
      } else if (item.result === 'completed' && !item.achievement_id) {
        control = details('Ghi thành tích', form(entry + field('title','Tên thành tích') +
          note('milestone','Cột mốc cá nhân sẽ chia sẻ khi công bố','',600) + evidence(), 'Lưu thành tích','achievement-create'));
      }
      return row(escape(item.name), item.note, item.result ? badge(item.result) : '<span class="meta">Chưa ghi kết quả</span>') + control;
    });
    const advance = draft ? panel('Chốt kết quả', transition(event,'complete','Hoàn tất hoạt động','challenge-update')) :
      event.state === 'completed' ? panel('Chia sẻ hoạt động', transition(event,'publish','Công bố hoạt động','challenge-update')) : '';
    area(event.title, href(linkTo('challenges'), 'Challenge Club') +
      panel('Thông tin hoạt động', badge(event.state) + facts([['Ngày',event.event_on]]) + block(event.description)) +
      actions + panel('Người tham gia', participants) + advance +
      panel('Thành tích', compact(event.achievements, item => milestoneRow(item, true) +
        (event.state === 'published' && !item.published_at
          ? form(hidden('target',item.id), 'Công bố thành tích','achievement-publish') : ''))));
  }

  async function parentAccess(target) {
    const data = await api('/parent-access/' + target);
    const students = compact(data.students, student => {
      const verified = student.verified_at && !student.revoked_at;
      const inputs = hidden('target', target) + hidden('student_id', student.id);
      const confirmation = '<label class="check-field"><input type="checkbox" name="confirmed" value="true" required>Đã đối chiếu danh tính và quan hệ với học viên</label>';
      return row(escape(student.name), verified ? 'Xác minh ' + timestamp(student.verified_at) :
        student.revoked_at ? 'Đã thu hồi' : 'Chưa xác minh') +
        (verified ? form(inputs, 'Thu hồi quyền xem', 'parent-revoke') : form(inputs + confirmation, 'Xác minh liên kết', 'parent-verify'));
    }, 'Chưa có học viên liên kết trong hồ sơ.');
    const canInvite = data.students.some(student => student.verified_at && !student.revoked_at) && (!data.account || data.account.state === 'invited');
    const suggested = data.account?.email || (data.guardian.contact.includes('@') ? data.guardian.contact : '');
    const invite = canInvite ? details('Tạo lời mời vào cổng phụ huynh', form(hidden('target', target) +
      field('email', 'Email đã đối chiếu với phụ huynh', { type: 'email', value: suggested, maxlength: 254 }),
      'Tạo liên kết mời', 'parent-invite')) : '';
    return panel('Quyền xem cổng phụ huynh', (data.account ? facts([['Email', data.account.email], ['Tài khoản', labels[data.account.state]]]) : '') + students) + invite;
  }

  async function portal(part, target, subpage, item) {
    if (!part) {
      const data = await lookup('/parent/students');
      area('Học viên của tôi', panel('Hồ sơ có quyền xem', list(data, student =>
        href('/parent/students/' + student.id, student.name), 'Tài khoản chưa có học viên được xác minh.')));
      return;
    }
    if (part !== 'students' || !target || subpage && (subpage !== 'reports' || !item)) {
      area('Không tìm thấy trang', href('/parent', 'Học viên của tôi'));
      return;
    }
    const base = '/parent/students/' + target;
    if (subpage === 'reports') {
      const report = await api(base + '/reports/' + item);
      area('Báo cáo · ' + report.student, href(base, 'Quay lại hồ sơ học viên') +
        panel('Báo cáo đã công bố', facts([['Kỳ', report.period], ['Bản', String(report.edition)],
          ['Đã công bố', timestamp(report.published_at)]])) + reportBody(report));
      return;
    }
    const data = await api(base);
    area(data.student.name, href('/parent', 'Chọn học viên') +
      panel('Báo cáo tiến độ đã công bố', compact(data.reports, report => row(
        href(base + '/reports/' + report.id, 'Kỳ ' + report.period + ' · Bản ' + report.edition),
        timestamp(report.published_at)), 'Chưa có báo cáo đã công bố.')) +
      panel('Lịch lớp trong 15 ngày', compact(data.schedule, lesson =>
        row(escape(lesson.class_name), hm(lesson.starts) + ' – ' + hm(lesson.ends), badge(lesson.session_status)))) +
      panel('Lịch coaching trong 15 ngày', compact(data.coaching_schedule, coach =>
        row('Coaching', hm(coach.starts) + ' – ' + hm(coach.ends)))) +
      panel('Chuyên cần gần đây', compact(data.attendance, attendanceRow)) +
      panel('Challenge Club', compact(data.challenges, item => row(escape(item.title), item.event_on, badge(item.result)) + block(item.description))) +
      panel('Thành tích đã công bố', compact(data.achievements, item => milestoneRow(item))), 'Lịch hiển thị theo giờ Việt Nam');
  }

  const commands = {
    'rubric-create': {
      endpoint: '/rubrics',
      prepare: ({ criteria, ...body }) => ({ ...body, criteria: criteria.split(/\r?\n/).map(value => value.trim()).filter(Boolean) })
    },
    'assessment-create': {
      endpoint: '/assessments',
      prepare: ({ rubric_criterion, score, ...body }) => {
        const [rubric_id, criterion] = rubric_criterion.split(':');
        return { ...body, rubric_id, criterion: Number(criterion), score: Number(score) };
      }
    },
    'coach-create': { endpoint: '/coaching-sessions', url: result => linkTo('coaching', result.id) },
    'coach-update': { endpoint: '/coaching-sessions/:id', method: 'PATCH' },
    'growth-report-create': { endpoint: '/parent-reports', url: result => linkTo('parent-reports', result.id) },
    'growth-report-update': { endpoint: '/parent-reports/:id', method: 'PATCH' },
    'challenge-create': { endpoint: '/challenges', url: result => linkTo('challenges', result.id) },
    'challenge-update': { endpoint: '/challenges/:id', method: 'PATCH' },
    'challenge-participant': { endpoint: '/challenges/:id/participants' },
    'achievement-create': { endpoint: '/challenges/:id/achievements' },
    'achievement-publish': { endpoint: '/achievements/:id/publish' },
    'parent-verify': { endpoint: '/parent-access/:id/verify', prepare: body => ({ ...body, confirmed: body.confirmed === 'true' }) },
    'parent-revoke': { endpoint: '/parent-access/:id/revoke' },
    'parent-invite': { endpoint: '/parent-access/:id/invite', success: ui.showInvite }
  };

  return {
    pages: { assessments: assessmentPage, coaching: coachingPage, 'growth-passport': passportPage,
      'parent-reports': reportPage, challenges: challengePage },
    commands, parentAccess, portal
  };
}
