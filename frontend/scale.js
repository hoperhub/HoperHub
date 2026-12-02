export function createScalePages(ui) {
  const { api, lookup, options, query, area, panel, details, compact, row, list, facts, search, metrics, form,
    field, note, dateField, hidden, placeholder, selection, href, badge, escape, timestamp, today, money } = ui;
  const period = () => query.get('period') || today().slice(0, 7);
  const versioned = item => hidden('target', item.id) + hidden('version', item.version);
  const editable = item => item.owner === ui.user().id && ['draft','returned'].includes(item.state);
  const amountField = (value = '') => field('amount','Số tiền (VND)',{ type:'number',min:1,max:1000000000,value });
  const monthField = value => field('period','Kỳ (YYYY-MM)',{ value,maxlength:7 });
  const monthFilter = (withSearch = false) => `<form method="get" class="filters">${monthField(period())}
    ${withSearch ? field('q','Tên, nhóm hoặc người lập',{ value:query.get('q') || '',required:false,maxlength:100 }) : ''}
    <button class="button quiet">Xem kỳ</button></form>`;
  const endpointFor = kind => kind === 'expense' ? 'expenses' : 'payroll';
  const decisionLabels = { submit:'Gửi duyệt', approve:'Duyệt', return:'Trả lại' };
  const history = item => panel('Lịch sử phê duyệt', compact(item.decisions, decision =>
    row(escape(decisionLabels[decision.action]), decision.actor_name + ' · ' + timestamp(decision.at)) +
    (decision.reason ? `<p class="long-text">${escape(decision.reason)}</p>` : '')));

  async function approvalControls(item, kind) {
    const common = versioned(item) + hidden('kind',kind);
    if (editable(item) || item.state === 'submitted' && item.owner === ui.user().id) {
      const reviewers = (await api('/approvals/reviewers')).items;
      const reroute = item.state === 'submitted';
      return details(reroute ? 'Đổi người duyệt' : 'Gửi phê duyệt', reviewers.length
        ? form(common + hidden('action','submit') + field('approver','Người duyệt',{ choices:placeholder(selection(reviewers)),value:item.approver || '' }) +
          note('reason','Lý do hoặc ghi chú','',500,reroute), reroute ? 'Cập nhật người duyệt' : 'Gửi duyệt','scale-approval')
        : '<p class="muted">Cần thêm một tài khoản tài chính đang hoạt động.</p>');
    }
    if (item.state === 'submitted' && item.approver === ui.user().id) {
      return details('Duyệt hồ sơ', form(common + hidden('action','approve') +
        note('reason','Căn cứ duyệt','',500),'Duyệt hồ sơ','scale-approval')) +
        details('Trả lại để chỉnh sửa', form(common + hidden('action','return') +
          note('reason','Lý do trả lại','',500),'Trả lại','scale-approval'));
    }
    return '';
  }

  function expenseFields(item) {
    return field('title','Tên khoản chi',{ value:item?.title }) +
      field('category','Nhóm chi',{ value:item?.category,maxlength:60 }) +
      dateField('incurred_on','Ngày phát sinh',item?.incurred_on) + amountField(item?.amount) +
      hidden('document_id',item?.document_id || '') +
      `<label>${item ? 'Thay chứng từ' : 'Chứng từ'} (PDF, PNG hoặc JPEG, tối đa 1 MB)
        <input name="document" type="file" accept="application/pdf,image/png,image/jpeg" ${item ? '' : 'required'}>
      </label>`;
  }

  async function expenses(target) {
    if (!target) {
      const data = await api('/expenses?' + new URLSearchParams({ ...Object.fromEntries(query),period:period() }));
      area('Chi phí', details('Thêm khoản chi', form(expenseFields(),'Lưu bản nháp','expense-create')) +
        monthFilter(true) + panel('Các khoản chi', list(data, item => row(href('/hub/expenses/' + item.id,item.title),
          item.category + ' · ' + item.incurred_on + ' · ' + money(item.amount) + ' · ' + item.owner_name,badge(item.state)))));
      return;
    }
    const item = await api('/expenses/' + target);
    area(item.title, href('/hub/expenses?period=' + item.incurred_on.slice(0,7),'Chi phí') +
      panel('Thông tin khoản chi', badge(item.state) + facts([
        ['Nhóm chi',item.category],['Ngày phát sinh',item.incurred_on],['Số tiền',money(item.amount)],['Người lập',item.owner_name]
      ]) + form(hidden('target',item.document_id),'Tải chứng từ · ' + item.filename,'expense-download')) +
      (editable(item) ? details('Sửa khoản chi',form(versioned(item) + expenseFields(item),'Lưu thay đổi','expense-update')) : '') +
      await approvalControls(item,'expense') + history(item));
  }

  const basis = { session:'Theo buổi', hour:'Theo giờ' };
  const kinds = { regular:'Buổi thường', substitute:'Dạy thay', makeup:'Học bù','substitute+makeup':'Dạy thay và học bù' };
  async function payroll(target) {
    if (!target) {
      const [data,rates] = await Promise.all([lookup('/payroll'),api('/teacher-rates?limit=100')]);
      let setup = '';
      if (ui.user().role === 'ceo') {
        const teachers = await options('/payroll/teachers');
        setup = details('Thêm mức thù lao', form(field('teacher_id','Giáo viên',{ choices:placeholder(selection(teachers)) }) +
          dateField('starts','Có hiệu lực từ ngày') + field('basis','Cách tính',{ choices:Object.entries(basis) }) +
          amountField(),'Lưu mức thù lao','teacher-rate'));
      }
      area('Lương giáo viên', setup + panel('Mức thù lao', compact(rates.items, item =>
        row(escape(item.teacher), item.starts + ' · ' + basis[item.basis], escape(money(item.amount))))) +
        details('Tính bảng lương nháp',form(monthField(period()),'Tính kỳ lương','payroll-create')) +
        panel('Kỳ lương',list(data, item => row(href('/hub/payroll/' + item.id,item.period),'',badge(item.state)))));
      return;
    }
    const item = await api('/payroll/' + target);
    const canEdit = editable(item);
    const controls = canEdit
      ? details('Tính lại từ lịch dạy',form(versioned(item),'Tính lại','payroll-refresh')) +
          (item.lines.length ? details('Ghi điều chỉnh có lý do',form(versioned(item) +
            field('session_id','Buổi dạy',{ choices:placeholder(item.lines.map(line => [line.session_id,line.teacher_name + ' · ' + line.class_name + ' · ' + timestamp(line.starts)])) }) +
            field('delta','Số tiền tăng hoặc giảm (VND)',{ type:'number',min:-1000000000,max:1000000000 }) +
            note('reason','Lý do điều chỉnh','',500),'Ghi điều chỉnh','payroll-adjust')) : '')
      : '';
    const totals = new Map();
    for (const line of item.lines) totals.set(line.teacher_id, {
      name:line.teacher_name, amount:(totals.get(line.teacher_id)?.amount || 0) + line.total
    });
    area('Kỳ lương ' + item.period, href('/hub/payroll','Các kỳ lương') +
      panel('Tổng theo giáo viên',badge(item.state) + facts([['Tổng kỳ lương',money(item.total)]]) +
        compact([...totals.values()], teacher => row(escape(teacher.name),'',escape(money(teacher.amount))))) +
      controls + panel('Căn cứ theo buổi dạy',compact(item.lines, line => row(
        ui.user().role === 'ceo' ? href('/hub/schedule/' + line.session_id,line.teacher_name) : escape(line.teacher_name),
        line.class_name + ' · ' + timestamp(line.starts) + ' – ' + timestamp(line.ends) + ' · ' + kinds[line.kind],
        escape(money(line.total))) + `<p class="meta">Mã buổi ${escape(line.session_id)} · ${escape(basis[line.basis])} ${escape(money(line.rate_amount))} · Gốc ${escape(money(line.amount))}</p>`)) +
      panel('Lịch sử điều chỉnh',compact(item.adjustments, adj => row(escape(money(adj.delta)),adj.reason + ' · ' + timestamp(adj.created_at)) +
        `<p class="meta">Mã buổi ${escape(adj.session_id)}${adj.voided_at ? ' · Đã hủy: ' + escape(adj.void_reason) : ''}</p>` +
        (canEdit && !adj.voided_at ? details('Hủy điều chỉnh',form(versioned(item) + hidden('adjustment_id',adj.id) +
          note('reason','Lý do hủy điều chỉnh','',500),'Hủy điều chỉnh','payroll-void')) : ''))) +
      await approvalControls(item,'payroll') + history(item));
  }

  async function approvals() {
    const data = await lookup('/approvals');
    area('Phê duyệt tài chính',panel('Hồ sơ chờ duyệt',list(data, item => row(
      href('/hub/' + endpointFor(item.kind) + '/' + item.id,item.title),
      (item.kind === 'expense' ? 'Chi phí' : 'Kỳ lương') + ' · ' + (item.approver === ui.user().id ? 'Bạn duyệt' : 'Bạn lập')))));
  }

  async function financePeriods() {
    const data = await api('/finance-periods?period=' + encodeURIComponent(period()));
    area('Báo cáo thu chi',monthFilter() + metrics([
      ['Học phí thực thu',money(data.collected),'/hub/payments'],['Chi phí đã duyệt',money(data.expenses),'/hub/expenses?period=' + data.period],
      ['Lương đã duyệt',money(data.payroll),data.payroll_id ? '/hub/payroll/' + data.payroll_id : undefined]
    ]) + panel('Chi phí đã duyệt theo nhóm',compact(data.groups,item => row(escape(item.category),item.count + ' khoản',escape(money(item.amount))))));
  }

  const policyTitles = { trial:'Lịch học thử', lesson:'Buổi sắp diễn ra', attendance:'Thiếu điểm danh', tuition:'Học phí đến hạn', report:'Báo cáo đã công bố' };
  const audiences = { trial:['teacher','admissions'],lesson:['teacher','parent'],attendance:['teacher','academic'],tuition:['parent','finance'],report:['parent'] };
  const audienceNames = { teacher:'Giáo viên phụ trách', admissions:'Tuyển sinh', parent:'Phụ huynh đã xác minh', academic:'Quản lý học thuật', finance:'Học phí' };
  const channelNames = { inbox:'Hộp thư Hub', sandbox:'Kênh thử nghiệm' };
  const booleanChoices = [['true','Bật'],['false','Tắt']];

  async function notificationJobs(target) {
    if (target) {
      const job = await api('/notification-jobs/' + target);
      area(job.title, href('/hub/notification-jobs','Hàng đợi thông báo') +
        panel('Thông báo',badge(job.state) + facts([['Kênh',channelNames[job.channel]],['Hẹn gửi',timestamp(job.due_at)],['Số lần thử',String(job.attempts)],['Lỗi',job.last_error]]) +
          `<p>${escape(job.message)}</p>` +
          (job.state === 'failed' ? form(hidden('target',job.id),'Thử gửi lại','notification-retry') : '')) +
        panel('Nhật ký gửi',compact(job.history,item => row(badge(item.outcome),timestamp(item.at) + (item.reason ? ' · ' + item.reason : '')))));
      return;
    }
    const [data,policies] = await Promise.all([lookup('/notification-jobs'),api('/notification-policies')]);
    const filters = `<form method="get" class="filters">${field('state','Trạng thái',{ choices:placeholder([
      ['queued','Đang chờ'],['failed','Lỗi'],['sent','Đã gửi'],['cancelled','Đã hủy']
    ],'Tất cả'),value:query.get('state') || '',required:false })}<button class="button quiet">Lọc</button></form>`;
    area('Hàng đợi thông báo',details('Quy tắc gửi',policies.items.map(policy => details(policyTitles[policy.event_type],
      form(hidden('target',policy.event_type) + field('enabled','Quy tắc',{ choices:booleanChoices,value:String(Boolean(policy.enabled)) }) +
        field('audience','Người nhận',{ choices:audiences[policy.event_type].map(audience => [audience,audienceNames[audience]]),value:policy.audience }) +
        field('channel','Kênh',{ choices:Object.entries(channelNames),value:policy.channel }) +
        field('hours',['attendance','report'].includes(policy.event_type) ? 'Gửi sau (giờ)' : 'Nhắc trước (giờ)',{
          type:'number',min:0,max:policy.event_type === 'report' ? 144 : 168,value:policy.hours
        }),'Lưu quy tắc','notification-policy'))).join('')) +
      panel('Thông báo đã tạo',form('','Quét và xử lý ngay','notification-process') + filters +
        list(data,item => row(href('/hub/notification-jobs/' + item.id,item.title),
          item.recipient_name + ' · ' + timestamp(item.due_at) + (item.last_error ? ' · ' + item.last_error : ''),badge(item.state)))));
  }

  async function inbox() {
    const data = await lookup('/inbox');
    area('Thông báo',panel('Hộp thư Hub',list(data,item => row(escape(item.title),timestamp(item.due_at)) +
      `<p>${escape(item.message)}</p>` +
      (item.read_at ? '<small>Đã đọc</small>' : form(hidden('target',item.id),'Đánh dấu đã đọc','notification-read')))));
  }

  async function integrations(target) {
    if (target) {
      const item = await api('/integrations/' + target);
      area(item.payload.title, href('/hub/integrations','Tích hợp lịch') +
        panel('Đối soát đồng bộ',badge(item.state) + facts([['Bắt đầu',timestamp(item.payload.starts)],['Kết thúc',timestamp(item.payload.ends)],
          ['Mã buổi học',item.source_id],['Mã xác nhận',item.confirmation?.provider_event_id],['Xác nhận lúc',timestamp(item.confirmation?.confirmed_at)],
          ['Lịch nguồn',item.current ? 'Khớp phiên bản này' : 'Đã thay đổi'],['Lỗi',item.last_error]]) +
          (item.current && item.state !== 'synced' ? form(hidden('target',item.id),'Thử đồng bộ lại','integration-retry') : '') +
          (!item.current ? form(hidden('source_id',item.source_id),'Gửi phiên bản hiện tại','integration-sync') : '')) +
        panel('Nhật ký đồng bộ',compact(item.history,entry => row(badge(entry.outcome),timestamp(entry.at) + (entry.reason ? ' · ' + entry.reason : '')))));
      return;
    }
    const [data,sources] = await Promise.all([lookup('/integrations'),options('/integrations/calendar-sources')]);
    area('Tích hợp lịch',details('Trạng thái nhà cung cấp thử nghiệm',form(
      field('available','Kết nối',{ choices:[['true','Hoạt động'],['false','Gián đoạn']],value:String(data.available) }),
      'Lưu trạng thái','integration-provider')) +
      (sources.length ? details('Đồng bộ buổi học',form(field('source_id','Buổi học',{ choices:placeholder(sources.map(item =>
        [item.id,item.name + ' · ' + timestamp(item.starts)])) }),'Gửi lịch','integration-sync')) : '') +
      panel('Lịch sử yêu cầu',list(data,item => row(href('/hub/integrations/' + item.id,item.source_id),
        timestamp(item.updated_at) + (item.last_error ? ' · ' + item.last_error : ''),badge(item.state)))), 'Môi trường thử nghiệm');
  }

  async function attach({ document, ...fields }) {
    if (!document?.size) return fields;
    if (document.size > 1048576) throw new Error('Chứng từ vượt quá 1 MB.');
    const contents = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(new Error('Không đọc được chứng từ.'));
      reader.readAsDataURL(document);
    });
    const result = await api('/expense-documents',{ method:'POST',body:{ filename:document.name,media_type:document.type,contents } });
    return { ...fields,document_id:result.id };
  }

  function download(document, submittedForm) {
    const bytes = Uint8Array.from(atob(document.contents),character => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes],{ type:'application/octet-stream' }));
    const link = window.document.createElement('a');
    link.href = url;
    link.download = document.filename;
    submittedForm.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  return {
    pages: { expenses,payroll,approvals,'finance-periods':financePeriods,'notification-jobs':notificationJobs,
      notifications:inbox,integrations },
    commands: {
      'expense-create': { endpoint:'/expenses',keyed:true,prepare:attach,url:result => '/hub/expenses/' + result.id },
      'expense-update': { endpoint:'/expenses/:id',method:'PATCH',prepare:attach },
      'expense-download': { endpoint:'/expense-documents/:id',method:'GET',success:download },
      'scale-approval': { endpoint:'/approvals/:id' },
      'teacher-rate': { endpoint:'/teacher-rates' },
      'payroll-create': { endpoint:'/payroll',url:result => '/hub/payroll/' + result.id },
      'payroll-refresh': { endpoint:'/payroll/:id/refresh' },
      'payroll-adjust': { endpoint:'/payroll/:id/adjustments',prepare:body => ({ ...body,delta:Number(body.delta) }) },
      'payroll-void': { endpoint:'/payroll/:id/void-adjustment' },
      'notification-process': { endpoint:'/notification-jobs/process' },
      'notification-policy': { endpoint:'/notification-policies/:id',method:'PATCH',
        prepare:body => ({ ...body,enabled:body.enabled === 'true',hours:Number(body.hours) }) },
      'notification-retry': { endpoint:'/notification-jobs/:id/retry' },
      'notification-read': { endpoint:'/inbox/:id/read' },
      'integration-provider': { endpoint:'/integrations/sandbox',method:'PATCH',
        prepare:body => ({ available:body.available === 'true' }) },
      'integration-sync': { endpoint:'/integrations/calendar',url:result => '/hub/integrations/' + result.id },
      'integration-retry': { endpoint:'/integrations/:id/retry' }
    }
  };
}
