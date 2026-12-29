import {Body,Controller,Headers,Module,Post} from '@nestjs/common';
import {BaseController} from '@fsiaonma/elpis/nest';
import {upload,lookup} from './service';
@Controller('api/resumes')
class Resume extends BaseController {
  @Post() async add(@Body('text') text:unknown,@Headers('cookie') cookie='') {
    const token = process.env.LAB_SESSION;
    const allowed = !!token && cookie.split(/; */).includes('lab='+token);
    if (!allowed) return this.fail('访问被拒绝',40301);
    try {
      const id = upload(text,allowed);
      return this.success(await lookup.invoke({id},{allowed}));
    } catch { return this.fail('请检查简历格式和技能',442); }
  }
}
@Module({controllers:[Resume]})
export class ResumeModule {}
