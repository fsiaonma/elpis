import {Body,Controller,Headers,Module,Post} from '@nestjs/common';
import {BaseController} from '@fsiaonma/elpis/nest';
import {lookup,authorizedIds} from './service';

@Controller('api/recommendations')
class Suggestions extends BaseController {
  @Post() async recommend(@Body('role') role:unknown,@Headers('cookie') cookie='') {
    const token = process.env.LAB_SESSION;
    const allowed = !!token && cookie.split(/; */).includes('lab='+token);
    if (!allowed) return this.fail('访问被拒绝',40301);
    if (role!=='前端' && role!=='数据') return this.fail('请选择岗位',442);
    const matches:{name:string;role:string}[] = [];
    for (const id of authorizedIds({allowed})) {
      const profile = await lookup.invoke({id},{allowed});
      if (profile.role===role) matches.push({name:profile.name,role});
    }
    return this.success(matches);
  }
}
@Module({controllers:[Suggestions]})
export class SuggestionsModule {}
