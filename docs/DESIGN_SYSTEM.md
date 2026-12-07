# Hoper Hub Design System

Đặc tả thị giác chính thức của [Option C](UI_DESIGN_DIRECTION.md). Thiết kế A3 giữ tiêu chí nghiệp vụ và lịch sử. [Audit](UI_TEMPLATE_AUDIT.md) ghi giá trị CSS gốc của CMS Full Form. CSS Option C giữ cấu trúc biến semantic và font Inter từ mẫu, áp bề mặt trắng, viền nhẹ và mật độ thao tác mới trong scope workspace.

| Token | Giá trị và cách dùng |
|---|---|
| canvas / chrome / surface | #f7f9fd / #f5f7fc / #fff. Nền trang, mặt phụ, panel/modal. |
| navigation-rail / sidebar | #f4f7fc / #f7f9fd. Rail icon và sidebar hiện hành. |
| text / muted / brand-ink | #172236 / #59697e / #131d31. Chữ nội dung, metadata có độ tương phản, tiêu đề. |
| brand / primary-text / link | #2457e5 / #fff / #064eae. CTA, chữ CTA, nguồn. |
| border / control-border / focus | #e2e8f0 / #7d899b / #064eae. Viền panel, input, outline. |
| selected / hover / accent | #e5edff / #eff4fc / #facc15. Mục đang chọn, hover và dấu nhận diện Hoper. |
| success / success-surface | #165736 / #e8f5ee. Đã lưu hoặc hoàn tất. |
| warning / warning-surface | #674600 / #fff3cd. Chờ hoặc cần lưu ý. |
| danger / danger-surface | #88243b / #fcecee. Lỗi, hủy, quá hạn. |
| info / info-surface | #162a55 / #e5edff. Đã đặt lịch hoặc thông tin. |
| font-sans | Inter, system-ui, sans-serif. Số tiền dùng tabular-nums. |
| text-xs / sm / md / lg | 12/16, 14/20, 16/24, 18/26 px. Meta, body, card title, H2. |
| title / metric | 24/32, 28/36 px. H1 và KPI. |
| space-1/2/3/4/5/6/8/12 | 4/8/12/16/20/24/32/48 px. Khoảng label, grid, lề. |
| radius-control/panel/card | 6/8/8 px. Controls, bảng, dashboard. |
| shadow-panel / shadow-overlay | none / 0 12px 32px #162a5526. Bề mặt phẳng, độ nổi dành cho menu. |
| sidebar / rail / topbar / detail / page-max | 206–244/60/54/380–500/1600 px. Chrome, panel và chiều rộng nội dung. Rail dùng ô 40 px, hàng thực thể tối thiểu 42 px trên desktop. |
| control-height / focus / motion | 36 px, mobile 44 px / 2+2 px / 150 ms ease-out. |
| breakpoints | 768 chạm đầy đủ, 901 table, 1024 rail/sidebar, 1360 chi tiết trong grid. |

## Layout và usage

Shell gồm skip link, rail, sidebar theo mô-đun, toggle, topbar/breadcrumb và user menu. Desktop dùng rail và sidebar co gọn, mobile dùng drawer. PageContainer có nhịp dọc cho dashboard/report, list/detail, form create/edit, lịch và tài khoản. Dùng PageHeader cho H1, mô tả, badge và actions. Panel dùng heading cấp hai và cùng dữ liệu với trang đầy đủ. [Catalog](COMPONENT_CATALOG.md)

| Component | Props, trạng thái và cách dùng | Tránh |
|---|---|---|
| Button | Native props/ref, variant primary/secondary/danger/ghost, disabled. Nút icon có aria-label. | Dùng nút cho deep link |
| FormField, Select, SearchInput, Checkbox/Switch | Label trước, required, aria-invalid/error id. Search dùng input type search, switch có role và label. | Dùng placeholder thay label |
| PageContainer, PageHeader, Card, FormSection | Children, title, actions, semantic surface, form fieldset. Card KPI hoặc hàng chờ. | H1 lặp trong card |
| FilterBar, DataTable, Pagination | Inputs/actions, label, columns/rows ID và liên kết, căn phải số, card mobile, page/limit/total theo API. | Click cả hàng, kết xuất bulk action không có grant |
| Badge | value và nhãn rõ, tone semantic. | Chỉ dùng màu |
| Dialog, Drawer, Confirm | Modal native, label, Escape, close, focus trở lại trigger, confirm ghi hành động và hậu quả. | Đóng khi ghi thất bại |
| Dropdown, Tooltip | Disclosure account với link/nút, rail label ở hover và focus. | Menu ARIA thiếu bàn phím tương ứng |
| Loading, Skeleton, Empty, Error, Toast | Busy/skeleton trang trí, lỗi và retry, rỗng theo scope, thông báo inline sau khi API xác nhận. | Báo lưu thành công trước phản hồi |
| Agenda, SectionNav | Nhóm theo ngày, badge trạng thái, tabs là link khi có URL. | Dùng tab ARIA sai ngữ nghĩa |

Thực thi ở frontend/app/workspace/tokens.css và CSS/React dùng chung. Theme công khai và login dùng layout và ngôn ngữ cũ. Khi đổi giao diện chung, đồng bộ tài liệu này.

Ví dụ bố cục cho trang dữ liệu đã có filter và quyền thao tác.

```tsx
<PageContainer>
  <PageHeader title="Học viên" />
  <FilterBar onSubmit={apply} actions={<Button type="submit">Tìm kiếm</Button>}>
    <FormField label="Tìm theo tên" name="q" type="search" />
  </FilterBar>
  <DataTable label="Học viên" rows={students} columns={columns} />
</PageContainer>
```

Dùng nhãn văn bản hiện có cho trạng thái và giá trị tài chính. Giữ trường tiền dạng chuỗi do API cung cấp. Pattern xác nhận hành động ghi dùng Action có tiêu đề, nội dung và nút xác nhận rõ. Switch, sắp xếp và thao tác hàng loạt chỉ dùng khi có tương tác và quyền tương ứng.

`ResultsRegion` kết hợp vùng kết quả `aria-busy`, một vùng thông báo tải riêng và skeleton trực quan dùng chung. `DataTable` liên kết ô dữ liệu với tiêu đề hàng và cột bằng `headers` và `id`, kể cả khi CSS trình bày thành thẻ.
