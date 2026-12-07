# Component catalog · Option C

| Thành phần | Nguồn và quyết định | Sử dụng |
|---|---|---|
| AppShell, NavigationRail, SidebarGroup | Pattern phân nhóm và chrome của `templates/components/cmsfullform/{layout,sidebar,top-nav}.tsx`. Adapt vào `workspace/shell.tsx`, state React và grid CSS. | Dùng route và quyền hiện tại, aria-current, focus, drawer native. |
| PageContainer, PageHeader | Hoper dùng lại, tham chiếu header workspace của `templates/components/dashboard-cms/index.tsx`. | H1 ở trang, heading cấp hai ở panel. |
| Button, Field, Select, FilterBar, Action | Dùng lại Hoper. Kiểu nền, focus và density theo pattern `templates/components/ui/{button,input,select,field}.tsx`. | CTA đúng tên, dùng native label, giữ quy tắc CSRF và lỗi hiện có. |
| DataTable, Pagination, StatusBadge | Adapt `templates/components/ui/{table,pagination,badge}.tsx` trong `workspace/ui.tsx`. | Cột có heading, dòng chọn có link bàn phím và highlight. |
| Dialog, DetailPanel | Pattern `templates/components/ui/{dialog,sheet}.tsx`, dùng lại Dialog native Hoper. | Overlay modal khi hẹp, panel trong grid khi rộng. Dùng lại form và component nghiệp vụ trong panel. |
| ResultsRegion, EmptyState, ErrorState | Dùng lại workspace UI hiện hành. | Busy, một live region, hồi phục API, trạng thái rỗng. |
| Chỉ số, queue và Bars | Adapt lưới thống kê `templates/components/dashboard-cms/overview-stats.tsx`, giữ dữ liệu Dashboard V2 và markup đọc được. | Tách đơn vị tiền, chỉ hiển thị metric/queue được trả về. |

Không cần primitive chưa có tác vụ thật, gồm Board, QuickAdd cho Tasks, bulk, global search, upload và dark mode. [Audit nguồn](UI_TEMPLATE_AUDIT.md)
