import {Module,Controller,Post,Get,Headers,Body} from '@nestjs/common';
import {BaseController} from '@fsiaonma/elpis/nest';
import {change,lookup} from './service';
@Controller('api/staff')
class Directory extends BaseController {
  @Get() list() { return this.success(lookup()); }
  @Post() save(@Body() data:unknown,@Headers('cookie') cookie='') {
    const session = process.env.LAB_SESSION;
    if (!session || !cookie.split(/; */).includes('lab='+session)) return this.fail('仅管理员可修改',40301);
    try { return this.success(change(data,true)); }
    catch { return this.fail('请检查姓名、部门和在职员工',442); }
  }
}
@Module({controllers:[Directory]})
export class StaffModule {}
